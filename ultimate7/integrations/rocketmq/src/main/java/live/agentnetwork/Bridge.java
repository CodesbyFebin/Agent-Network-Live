package live.agentnetwork;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Map;
import org.apache.rocketmq.client.apis.ClientConfiguration;
import org.apache.rocketmq.client.apis.ClientServiceProvider;
import org.apache.rocketmq.client.apis.StaticSessionCredentialsProvider;
import org.apache.rocketmq.client.apis.consumer.FilterExpression;
import org.apache.rocketmq.client.apis.consumer.FilterExpressionType;
import org.apache.rocketmq.client.apis.consumer.SimpleConsumer;
import org.apache.rocketmq.client.apis.producer.Producer;

public final class Bridge {
 private static String env(String key){String v=System.getenv(key);return v==null?"":v;}
 private static void require(boolean ok){if(!ok)throw new IllegalArgumentException("Bridge input or configuration rejected");}
 private static String digest(byte[] raw)throws Exception{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw));}
 public static void main(String[] args)throws Exception{
  require(args.length==3&&(args[0].equals("send")||args[0].equals("verify"))&&args[1].matches("[0-9a-f]{32}")&&args[2].matches("[0-9a-f]{64}"));
  String endpoint=env("ANL_MQ_ENDPOINT"),topic=env("ANL_MQ_TOPIC"),ak=env("ANL_MQ_ACCESS_KEY"),sk=env("ANL_MQ_SECRET_KEY");
  require(endpoint.matches("[a-zA-Z0-9.-]+:[0-9]{1,5}")&&topic.matches("[A-Za-z0-9_-]{1,64}")&&ak.isEmpty()==sk.isEmpty());
  int port=Integer.parseInt(endpoint.substring(endpoint.lastIndexOf(':')+1));require(port>0&&port<=65535);
  boolean local=endpoint.startsWith("127.0.0.1:")&&env("ANL_MQ_LOCAL_PLAINTEXT").equals("yes");
  require(env("ANL_MQ_LOCAL_PLAINTEXT").isEmpty()||local);
  if(!ak.isEmpty())require(!local);
  var builder=ClientConfiguration.newBuilder().setEndpoints(endpoint).enableSsl(!local).setRequestTimeout(Duration.ofSeconds(5));
  if(!ak.isEmpty())builder.setCredentialProvider(new StaticSessionCredentialsProvider(ak,sk));
  var config=builder.build();var provider=ClientServiceProvider.loadService();
  byte[] bytes=System.in.readNBytes(1025);require(bytes.length>0&&bytes.length<=1024&&digest(bytes).equals(args[2]));
  String json=new String(bytes,StandardCharsets.UTF_8);
  String prefix="{\"artifactSha256\":\"";String suffix="\",\"eventId\":\""+args[1]+"\",\"schema\":\"anl.event.v1\"}";
  require(json.startsWith(prefix)&&json.endsWith(suffix)&&json.length()==prefix.length()+64+suffix.length()&&json.substring(prefix.length(),prefix.length()+64).matches("[0-9a-f]{64}"));
  if(args[0].equals("send")){
   try(Producer producer=provider.newProducerBuilder().setClientConfiguration(config).setTopics(topic).build()){
    var msg=provider.newMessageBuilder().setTopic(topic).setTag("ANL_REVIEWED_EVENT").setKeys(args[1]).setBody(bytes).build();
    var result=producer.send(msg);String id=result.getMessageId().toString();require(id.matches("[A-Za-z0-9_.:-]{1,128}"));System.out.println("ANL_MESSAGE_ID="+id);
   }
  }else{
   String group=env("ANL_MQ_VERIFY_GROUP");require(group.matches("[A-Za-z0-9_-]{1,64}"));
   try(SimpleConsumer consumer=provider.newSimpleConsumerBuilder().setClientConfiguration(config).setConsumerGroup(group).setAwaitDuration(Duration.ofSeconds(3)).setSubscriptionExpressions(Map.of(topic,new FilterExpression("ANL_REVIEWED_EVENT",FilterExpressionType.TAG))).build()){
    for(int i=0;i<8;i++)for(var msg:consumer.receive(16,Duration.ofSeconds(15))){
     ByteBuffer body=msg.getBody();byte[] got=new byte[body.remaining()];body.get(got);
     if(digest(got).equals(args[2])&&java.util.Arrays.equals(got,bytes)){consumer.ack(msg);System.out.println("ANL_RECEIVED_SHA256="+args[2]);return;}
    }
    throw new IllegalStateException("Exact message was not received");
   }
  }
 }
}
