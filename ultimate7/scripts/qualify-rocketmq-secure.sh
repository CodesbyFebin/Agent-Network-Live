#!/usr/bin/env bash
# Disposable actual broker/proxy qualification. No external hosts or real credentials.
set -euo pipefail
base="$(mktemp -d)"
net="anl-secure-mq-$RANDOM"
names="$net-namesrv"
broker="$net-broker"
cleanup() {
  # Do not print unfiltered broker logs that may contain generated credentials.
  docker rm -f "$broker" "$names" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  rm -rf "$base"
}
trap cleanup EXIT
image=apache/rocketmq:5.3.2
docker pull "$image"
home="$(docker run --rm --entrypoint sh "$image" -c 'printf "%s" "$ROCKETMQ_HOME"')"
test -n "$home"
test "${home:0:1}" = /
ak="anltest$(openssl rand -hex 8)"
sk="$(openssl rand -hex 24)"
echo "::add-mask::$ak"
echo "::add-mask::$sk"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=ANL disposable broker' -addext 'subjectAltName=IP:127.0.0.1' -keyout "$base/server.key" -out "$base/server.pem" >/dev/null 2>&1
# The private ephemeral material is only exposed to this disposable container.
chmod 755 "$base"; chmod 644 "$base/server.key" "$base/server.pem"
printf '%s\n' 'brokerIP1=127.0.0.1' 'brokerName=anl-secure-broker' 'brokerClusterName=DefaultCluster' 'autoCreateTopicEnable=false' 'autoCreateSubscriptionGroup=false' > "$base/broker.conf"
printf '%s\n' '{"proxyMode":"LOCAL","rocketMQClusterName":"DefaultCluster","grpcServerPort":8081,"enableACL":true,"tlsTestModeEnable":false,"tlsKeyPath":"/tmp/anl-secure/server.key","tlsCertPath":"/tmp/anl-secure/server.pem"}' > "$base/proxy.json"
cat > "$base/plain_acl.yml" <<YAML
globalWhiteRemoteAddresses: []
accounts:
  - accessKey: $ak
    secretKey: $sk
    admin: false
    defaultTopicPerm: DENY
    defaultGroupPerm: DENY
    topicPerms:
      - ANL_SECURE=PUB|SUB
    groupPerms:
      - ANL_SECURE_VERIFY=SUB
YAML
chmod 644 "$base/plain_acl.yml" "$base/proxy.json" "$base/broker.conf"
docker network create "$net"
docker run -d --name "$names" --network "$net" "$image" sh mqnamesrv
docker run -d --name "$broker" --network "$net" -p 127.0.0.1:8081:8081 -e "NAMESRV_ADDR=$names:9876" -e JAVA_OPT_EXT="-Xms512m -Xmx512m -Xmn128m" -v "$base:/tmp/anl-secure:ro" -v "$base/plain_acl.yml:$home/conf/plain_acl.yml:ro" "$image" sh mqbroker -n "$names:9876" -c /tmp/anl-secure/broker.conf --enable-proxy -pc /tmp/anl-secure/proxy.json
ready=0
for attempt in $(seq 1 30); do
 cluster="$(docker exec "$broker" sh mqadmin clusterList -n "$names:9876" 2>&1 || true)"
 if grep -q 'anl-secure-broker' <<< "$cluster" && (echo >/dev/tcp/127.0.0.1/8081) 2>/dev/null; then
  topic="$(docker exec "$broker" sh mqadmin updatetopic -n "$names:9876" -b 127.0.0.1:10911 -t ANL_SECURE 2>&1 || true)"
  group="$(docker exec "$broker" sh mqadmin updateSubGroup -n "$names:9876" -b 127.0.0.1:10911 -g ANL_SECURE_VERIFY 2>&1 || true)"
  route="$(docker exec "$broker" sh mqadmin topicRoute -n "$names:9876" -t ANL_SECURE 2>&1 || true)"
  if grep -q 'create topic to .* success' <<< "$topic" && grep -q 'create subscription group to .* success' <<< "$group" && grep -q 'anl-secure-broker' <<< "$route"; then ready=1; break; fi
 fi
 sleep 4
done
test "$ready" = 1
jar=integrations/rocketmq/target/anl-rocketmq-1.0.0.jar
export ANL_MQ_ENDPOINT=127.0.0.1:8081 ANL_MQ_TOPIC=ANL_SECURE ANL_MQ_VERIFY_GROUP=ANL_SECURE_VERIFY
export ANL_MQ_AUTHORIZED_TEST=yes ANL_MQ_ACCESS_KEY="$ak" ANL_MQ_SECRET_KEY="$sk"
export ANL_MQ_TLS_CA="$base/server.pem" ANL_MQ_TLS_SERVER_NAME=127.0.0.1
export ANL_MQ_TLS_CA_SHA256="$(sha256sum "$base/server.pem" | cut -d' ' -f1)"
export ANL_MQ_TLS_PEER_PIN="$(openssl x509 -in "$base/server.pem" -outform DER | sha256sum | cut -d' ' -f1)"
export ANL_MQ_JAR_SHA256="$(sha256sum "$jar" | cut -d' ' -f1)"
unset ANL_MQ_LOCAL_PLAINTEXT
node --test tests/rocketmq-auth.mjs
