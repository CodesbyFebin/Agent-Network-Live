//! Pure verification building blocks. No server authority until compiled and parity-qualified.

// R7 (AutoVerify + ReplayX) — pure modules, parity reference: the TypeScript standalone.
pub mod autoverify;
pub mod replayx;
// R8 — Bugython scope lock (authorized local static review).
pub mod bugython;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use ed25519_dalek::{Signature, VerifyingKey};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Facts {
    pub principal_active: bool,
    pub operator: bool,
    pub manifest_valid: bool,
    pub grant_valid: bool,
    pub sequence_denied: bool,
}
pub fn evaluate(f: &Facts) -> (bool, &'static str) {
    if !f.principal_active || !f.operator { (false, "principal denied") }
    else if !f.manifest_valid { (false, "artifact drift or unapproved pin") }
    else if !f.grant_valid { (false, "missing, expired, exhausted or stale grant") }
    else if f.sequence_denied { (false, "live sequence denied") }
    else { (true, "pinned built-in / valid grant / sequence allowed") }
}
pub fn canonical(v: &Value) -> Result<String, String> {
    match v {
        Value::Null | Value::Bool(_) | Value::String(_) => serde_json::to_string(v).map_err(|e| e.to_string()),
        Value::Number(n) => match n.as_i64() {
            Some(x) if (-9007199254740991..=9007199254740991).contains(&x) => Ok(x.to_string()),
            _ => Err("non-safe integer".into()),
        },
        Value::Array(a) => Ok(format!("[{}]", a.iter().map(canonical).collect::<Result<Vec<_>,_>>()?.join(","))),
        Value::Object(o) => {
            let mut keys: Vec<_> = o.keys().collect();
            keys.sort_by(|a,b| a.encode_utf16().cmp(b.encode_utf16()));
            let entries = keys.into_iter().map(|k| -> Result<String,String> {
                Ok(format!("{}:{}", serde_json::to_string(k).map_err(|e| e.to_string())?, canonical(&o[k])?))
            }).collect::<Result<Vec<_>,_>>()?;
            Ok(format!("{{{}}}", entries.join(",")))
        }
    }
}
pub fn digest(v: &Value) -> Result<String, String> {
    Ok(hex::encode(Sha256::digest(canonical(v)?.as_bytes())))
}
pub fn verify_ed25519(v: &Value, public_key: &[u8;32], signature: &[u8;64]) -> Result<(), String> {
    let key = VerifyingKey::from_bytes(public_key).map_err(|e| e.to_string())?;
    key.verify_strict(canonical(v)?.as_bytes(), &Signature::from_bytes(signature)).map_err(|e| e.to_string())
}
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use ed25519_dalek::{Signer,SigningKey};
    #[test] fn all_boolean_policy_vectors() {
        for n in 0..32 {
            let f=Facts{principal_active:n&1!=0,operator:n&2!=0,manifest_valid:n&4!=0,grant_valid:n&8!=0,sequence_denied:n&16!=0};
            assert_eq!(evaluate(&f).0,n==15);
        }
    }
    #[test] fn shared_vectors() {
        let vectors:Value=serde_json::from_str(include_str!("../../tests/policy-vectors.json")).unwrap();
        for item in vectors.as_array().unwrap() {
            let f: Facts=serde_json::from_value(item["facts"].clone()).unwrap();
            let (allow,reason)=evaluate(&f);
            assert_eq!(json!({"allow":allow,"reason":reason}),item["expected"]);
            assert_eq!(digest(&item["facts"]).unwrap(),item["digest"].as_str().unwrap());
        }
    }
    #[test] fn strict_canonical() {
        assert_eq!(canonical(&json!({"z":2,"a":[true,null,"abc"]})).unwrap(),r#"{"a":[true,null,"abc"],"z":2}"#);
        assert!(canonical(&json!(9007199254740992_i64)).is_err());
        assert!(canonical(&json!(1.5)).is_err());
    }
    #[test] fn signature_rejects_mutation() {
        let key=SigningKey::from_bytes(&[7;32]);
        let value=json!({"tenant":"example","count":1});
        let sig=key.sign(canonical(&value).unwrap().as_bytes());
        assert!(verify_ed25519(&value,&key.verifying_key().to_bytes(),&sig.to_bytes()).is_ok());
        assert!(verify_ed25519(&json!({"tenant":"changed","count":1}),&key.verifying_key().to_bytes(),&sig.to_bytes()).is_err());
    }
}

/// Compatibility-only legacy policy oracle; native v7 admission remains unchanged.
pub mod legacy_policy;
