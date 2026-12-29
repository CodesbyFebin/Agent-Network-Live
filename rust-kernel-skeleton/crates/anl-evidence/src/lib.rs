//! anl-evidence — Ed25519 signed receipts, checkpoints and proof bundles.
//!
//! Phase R2 of the Ultimate 7.0 MAX blueprint. `sig` and `key_id` live outside
//! the hashed receipt body, so a v1 receipt still verifies and a v2 receipt
//! verifies *and* proves authorship.

use anl_core::{checkpoint_of, hash, verify_ledger, Checkpoint, Receipt, VerifyResult};
use ed25519_dalek::{Signature, Signer, SigningKey, VerifyingKey};
use serde::{Deserialize, Serialize};

/// Key id: first 16 hex of SHA-256 over the public key bytes.
pub fn key_id(vk: &VerifyingKey) -> String {
    hash(&hex::encode(vk.to_bytes()))[..16].to_string()
}

/// Build a signing key from 32 bytes of seed material.
/// Production: the seed comes from the OS keychain / KMS (phase R2).
pub fn signing_key(seed: &[u8; 32]) -> SigningKey {
    SigningKey::from_bytes(seed)
}

/// Sign a receipt: `sig` = Ed25519 over the receipt hash, `key_id` = the key id.
pub fn sign_receipt(r: &mut Receipt, key: &SigningKey) {
    let signature = key.sign(r.hash.as_bytes());
    r.sig = Some(hex::encode(signature.to_bytes()));
    r.key_id = Some(key_id(&key.verifying_key()));
}

/// Verify one receipt's signature against a public key.
pub fn verify_receipt(r: &Receipt, vk: &VerifyingKey) -> Result<(), String> {
    let sig_hex = r.sig.as_deref().ok_or_else(|| "unsigned receipt".to_string())?;
    let bytes = hex::decode(sig_hex).map_err(|e| e.to_string())?;
    let arr: [u8; 64] = bytes
        .as_slice()
        .try_into()
        .map_err(|_| "bad signature length".to_string())?;
    let signature = Signature::from_bytes(&arr);
    vk.verify_strict(r.hash.as_bytes(), &signature)
        .map_err(|e| e.to_string())
}

/// Verify the chain (v1 rules) and, when a receipt carries a signature, its
/// signature against `vk`.
pub fn verify_ledger_signed(
    list: &[Receipt],
    workspace: &str,
    pin: Option<&Checkpoint>,
    vk: &VerifyingKey,
) -> VerifyResult {
    let base = verify_ledger(list, workspace, pin);
    if !base.ok {
        return base;
    }
    for (i, r) in list.iter().enumerate() {
        if r.sig.is_some() {
            if let Err(e) = verify_receipt(r, vk) {
                return VerifyResult {
                    ok: false,
                    count: None,
                    head: None,
                    reason: Some(format!("Signature check failed at {}: {}", i, e)),
                };
            }
        }
    }
    base
}

/// A single-file proof: receipts + checkpoint + public key.
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ProofBundle {
    pub version: u32,
    pub workspace: String,
    pub receipts: Vec<Receipt>,
    pub checkpoint: Checkpoint,
    pub public_key: String,
    pub key_digest: String,
}

/// Build a bundle for the whole ledger (or a slice from `from`).
pub fn build_bundle(
    receipts: &[Receipt],
    workspace: &str,
    vk: &VerifyingKey,
    from: usize,
) -> ProofBundle {
    let slice: Vec<Receipt> = receipts.iter().skip(from).cloned().collect();
    let checkpoint = checkpoint_of(receipts, workspace);
    let pk = hex::encode(vk.to_bytes());
    let key_digest = hash(&pk);
    ProofBundle {
        version: 2,
        workspace: workspace.to_string(),
        receipts: slice,
        checkpoint,
        public_key: pk,
        key_digest,
    }
}

/// Verify a bundle offline: chain + checkpoint + signatures + key digest.
pub fn verify_bundle(b: &ProofBundle) -> Result<(), String> {
    let pk_bytes = hex::decode(&b.public_key).map_err(|e| e.to_string())?;
    let arr: [u8; 32] = pk_bytes
        .as_slice()
        .try_into()
        .map_err(|_| "bad public key".to_string())?;
    let vk = VerifyingKey::from_bytes(&arr).map_err(|e| e.to_string())?;
    if hash(&b.public_key) != b.key_digest {
        return Err("key digest mismatch".to_string());
    }
    if b.receipts.len() as u64 != b.checkpoint.count {
        return Err("checkpoint count mismatch".to_string());
    }
    let v = verify_ledger_signed(&b.receipts, &b.workspace, Some(&b.checkpoint), &vk);
    if !v.ok {
        return Err(v.reason.unwrap_or_else(|| "ledger invalid".to_string()));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use anl_core::append_receipt;
    use serde_json::json;

    fn ledger() -> Vec<Receipt> {
        let mut l = Vec::new();
        append_receipt(&mut l, "ws-1", "genesis", json!({"n": 0})).unwrap();
        append_receipt(&mut l, "ws-1", "test.one", json!({"n": 1})).unwrap();
        l
    }

    #[test]
    fn sign_then_verify() {
        let key = signing_key(&[7u8; 32]);
        let vk = key.verifying_key();
        let mut l = ledger();
        for r in l.iter_mut() {
            sign_receipt(r, &key);
        }
        assert!(verify_ledger_signed(&l, "ws-1", None, &vk).ok);
    }

    #[test]
    fn tampered_receipt_is_rejected() {
        let key = signing_key(&[7u8; 32]);
        let vk = key.verifying_key();
        let mut l = ledger();
        sign_receipt(&mut l[0], &key);
        l[0].hash = "0".repeat(64);
        assert!(!verify_ledger_signed(&l, "ws-1", None, &vk).ok);
    }

    #[test]
    fn wrong_key_is_rejected() {
        let key = signing_key(&[7u8; 32]);
        let other = signing_key(&[9u8; 32]).verifying_key();
        let mut l = ledger();
        sign_receipt(&mut l[0], &key);
        assert!(!verify_ledger_signed(&l, "ws-1", None, &other).ok);
    }

    #[test]
    fn bundle_verifies_offline() {
        let key = signing_key(&[7u8; 32]);
        let vk = key.verifying_key();
        let mut l = ledger();
        for r in l.iter_mut() {
            sign_receipt(r, &key);
        }
        let bundle = build_bundle(&l, "ws-1", &vk, 0);
        assert!(verify_bundle(&bundle).is_ok());
    }
}
