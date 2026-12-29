//! anl-core — canonical JSON, SHA-256, receipts and ledger verification.
//!
//! Phase R1 of the Ultimate 7.0 MAX blueprint. The parity reference is the
//! TypeScript kernel (`kernel-skeleton/src/*.ts`); every function here must
//! reproduce its output byte for byte on the golden vectors.

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};

/// `prev` of the first receipt.
pub const GENESIS_PREV: &str =
    "0000000000000000000000000000000000000000000000000000000000000000";

/// Canonical JSON: sorted object keys, JSON scalars, arrays, plain objects.
/// (Key order matches JavaScript for ASCII keys; non-ASCII key order follows
/// Unicode scalar order — note it in the parity report.)
pub fn canonical(v: &Value) -> Result<String, String> {
    match v {
        Value::Null => Ok("null".to_string()),
        Value::Bool(b) => Ok(if *b { "true" } else { "false" }.to_string()),
        Value::String(s) => serde_json::to_string(s).map_err(|e| e.to_string()),
        Value::Number(n) => {
            if let Some(i) = n.as_i64() {
                return Ok(i.to_string());
            }
            if let Some(u) = n.as_u64() {
                return Ok(u.to_string());
            }
            match n.as_f64() {
                Some(f) if f.is_finite() => {
                    if f.fract() == 0.0 && f.abs() < 9_007_199_254_740_991.0 {
                        Ok(format!("{}", f as i64))
                    } else {
                        Ok(format!("{}", f))
                    }
                }
                _ => Err("Unsupported canonical type".to_string()),
            }
        }
        Value::Array(items) => {
            let mut parts = Vec::with_capacity(items.len());
            for item in items {
                parts.push(canonical(item)?);
            }
            Ok(format!("[{}]", parts.join(",")))
        }
        Value::Object(map) => {
            let mut keys: Vec<&String> = map.keys().collect();
            keys.sort();
            let mut parts = Vec::with_capacity(keys.len());
            for k in keys {
                let key = serde_json::to_string(k).map_err(|e| e.to_string())?;
                parts.push(format!("{}:{}", key, canonical(&map[k])?));
            }
            Ok(format!("{{{}}}", parts.join(",")))
        }
    }
}

/// SHA-256 hex of a UTF-8 string.
pub fn hash(s: &str) -> String {
    hex::encode(Sha256::digest(s.as_bytes()))
}

/// SHA-256 hex of the canonical form of a JSON value.
pub fn digest(v: &Value) -> Result<String, String> {
    Ok(hash(&canonical(v)?))
}

pub fn valid_hex(v: &str) -> bool {
    v.len() == 64 && v.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

/// ISO-8601 `YYYY-MM-DDTHH:MM:SS(.sss)?Z` — the only shape the kernel writes.
pub fn date_ok(s: &str) -> bool {
    let b = s.as_bytes();
    if b.len() < 20 {
        return false;
    }
    let digit = |i: usize| b[i].is_ascii_digit();
    if !(digit(0) && digit(1) && digit(2) && digit(3) && b[4] == b'-' && digit(5) && digit(6)
        && b[7] == b'-' && digit(8) && digit(9) && (b[10] == b'T' || b[10] == b't')
        && digit(11) && digit(12) && b[13] == b':' && digit(14) && digit(15)
        && b[16] == b':' && digit(17) && digit(18))
    {
        return false;
    }
    b.ends_with(b"Z")
}

/// Current time as ISO-8601 UTC with milliseconds.
pub fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

/// 24-hex id derived from time. Replace with OS randomness (`getrandom`) in the
/// production crate — the skeleton keeps the dependency surface small.
pub fn id() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    hash(&format!("anl:{}:{}", nanos, std::process::id()))[..24].to_string()
}

/// One hash-chained ledger entry.
#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Receipt {
    pub seq: u64,
    pub prev: String,
    pub workspace: String,
    pub ts: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub data: Value,
    pub hash: String,
    pub id: String,
    pub created: String,
    /// v2: Ed25519 over the hash — excluded from the hashed body.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sig: Option<String>,
    /// v2: signing key id — excluded from the hashed body.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub key_id: Option<String>,
}

impl Receipt {
    /// The body that is hashed: {seq, prev, workspace, ts, type, data}.
    pub fn body(&self) -> Value {
        json!({
            "seq": self.seq,
            "prev": self.prev,
            "workspace": self.workspace,
            "ts": self.ts,
            "type": self.kind,
            "data": self.data,
        })
    }
}

/// Append a receipt to a ledger (seq = len, prev = last hash or GENESIS_PREV).
pub fn append_receipt(
    ledger: &mut Vec<Receipt>,
    workspace: &str,
    kind: &str,
    data: Value,
) -> Result<Receipt, String> {
    let prev = ledger
        .last()
        .map(|r| r.hash.clone())
        .unwrap_or_else(|| GENESIS_PREV.to_string());
    let ts = now_iso();
    let mut r = Receipt {
        seq: ledger.len() as u64,
        prev,
        workspace: workspace.to_string(),
        ts: ts.clone(),
        kind: kind.to_string(),
        data,
        hash: String::new(),
        id: id(),
        created: ts,
        sig: None,
        key_id: None,
    };
    r.hash = digest(&r.body())?;
    ledger.push(r.clone());
    Ok(r)
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Checkpoint {
    pub workspace: String,
    pub count: u64,
    pub head: String,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct VerifyResult {
    pub ok: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub count: Option<u64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub head: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub reason: Option<String>,
}

fn fail(reason: &str) -> VerifyResult {
    VerifyResult {
        ok: false,
        count: None,
        head: None,
        reason: Some(reason.to_string()),
    }
}

/// Verify a receipt chain (the v1 rules; signatures are checked by anl-evidence).
pub fn verify_ledger(list: &[Receipt], workspace: &str, pin: Option<&Checkpoint>) -> VerifyResult {
    if list.is_empty() {
        return fail("Empty ledger");
    }
    let mut prev = GENESIS_PREV.to_string();
    for (i, r) in list.iter().enumerate() {
        if r.seq != i as u64 {
            return fail(&format!("Invalid sequence at {}", i));
        }
        if r.workspace != workspace {
            return fail(&format!("Workspace mismatch at {}", i));
        }
        if r.prev != prev {
            return fail(&format!("Broken linkage at {}", i));
        }
        if !date_ok(&r.ts) || r.created != r.ts {
            return fail(&format!("Invalid timestamp at {}", i));
        }
        if r.kind.trim().is_empty() || r.kind.len() > 100 {
            return fail(&format!("Invalid type at {}", i));
        }
        if !valid_hex(&r.hash) {
            return fail(&format!("Invalid hash at {}", i));
        }
        if r.id.trim().is_empty() || r.id.len() > 100 {
            return fail(&format!("Invalid id at {}", i));
        }
        match digest(&r.body()) {
            Ok(h) if h == r.hash => {}
            _ => return fail(&format!("Digest mismatch at {}", i)),
        }
        prev = r.hash.clone();
    }
    if let Some(p) = pin {
        if p.workspace != workspace || p.count != list.len() as u64 || p.head != prev {
            return fail("External checkpoint mismatch");
        }
    }
    VerifyResult {
        ok: true,
        count: Some(list.len() as u64),
        head: Some(prev),
        reason: None,
    }
}

/// The checkpoint of a ledger (what `receipts verify --pin` pins).
pub fn checkpoint_of(list: &[Receipt], workspace: &str) -> Checkpoint {
    Checkpoint {
        workspace: workspace.to_string(),
        count: list.len() as u64,
        head: list
            .last()
            .map(|r| r.hash.clone())
            .unwrap_or_else(|| GENESIS_PREV.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_sorts_keys() {
        let v = json!({ "b": 1, "a": [true, null, "x"] });
        assert_eq!(canonical(&v).unwrap(), r#"{"a":[true,null,"x"],"b":1}"#);
    }

    #[test]
    fn sha256_vectors() {
        assert_eq!(
            hash(""),
            "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
        );
        assert_eq!(
            hash("abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );
    }

    #[test]
    fn chain_verifies_and_tamper_is_detected() {
        let mut ledger: Vec<Receipt> = Vec::new();
        append_receipt(&mut ledger, "ws-1", "genesis", json!({"n": 0})).unwrap();
        append_receipt(&mut ledger, "ws-1", "test.one", json!({"n": 1})).unwrap();
        assert!(verify_ledger(&ledger, "ws-1", None).ok);

        let mut tampered = ledger.clone();
        tampered[0].data = json!({"n": 99});
        let v = verify_ledger(&tampered, "ws-1", None);
        assert!(!v.ok);
        assert!(v.reason.unwrap_or_default().contains("Digest mismatch"));
    }

    #[test]
    fn empty_ledger_is_rejected() {
        assert!(!verify_ledger(&[], "ws-1", None).ok);
    }

    #[test]
    fn checkpoint_pin_must_match() {
        let mut ledger: Vec<Receipt> = Vec::new();
        append_receipt(&mut ledger, "ws-1", "genesis", json!({})).unwrap();
        let cp = checkpoint_of(&ledger, "ws-1");
        assert!(verify_ledger(&ledger, "ws-1", Some(&cp)).ok);
        let mut wrong = cp.clone();
        wrong.head = GENESIS_PREV.to_string();
        assert!(!verify_ledger(&ledger, "ws-1", Some(&wrong)).ok);
    }
}
