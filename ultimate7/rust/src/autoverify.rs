//! R7 — AutoVerify: the four task checks, the verification digest and the seal gate.
//!
//! Phase R7 of the Ultimate 7.0 MAX blueprint. Parity reference: the TypeScript
//! AutoVerify in the standalone (`g7.js`). Same four checks, same score, same
//! digest shape. Pure functions — no store, no receipts, no side effects.

use crate::digest;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

/// Default `settings.minSpec` — the shortest spec the first check accepts.
pub const DEFAULT_MIN_SPEC: u64 = 20;

/// The answer the SHA-256 vector check pins: sha256("abc").
pub const SHA256_ABC: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Check {
    pub name: String,
    pub pass: bool,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Verification {
    pub checks: Vec<Check>,
    pub score: f64,
    pub passed: bool,
    /// `digest({spec, repo, settings, checks})` — what a seal binds to.
    pub digest: String,
}

fn check(name: &str, pass: bool, detail: impl Into<String>) -> Check {
    Check { name: name.to_string(), pass, detail: detail.into() }
}

/// The four checks, in the same order as the TypeScript AutoVerify.
///
/// * `spec` — the task specification text
/// * `repo` — the task's repository record (must be present)
/// * `vector` — the submitted sha256("abc") answer
/// * `chain_ok` — result of verifying the receipt chain
pub fn check_task(
    spec: &str,
    repo: Option<&Value>,
    vector: Option<&str>,
    chain_ok: bool,
    min_spec: u64,
) -> Vec<Check> {
    let spec_len = spec.chars().count() as u64;
    vec![
        check(
            "Spec length",
            spec_len >= min_spec,
            format!("{} of {} characters", spec_len, min_spec),
        ),
        check(
            "Repository present",
            repo.is_some(),
            if repo.is_some() { "repository record found" } else { "no repository record" },
        ),
        check(
            "SHA-256 vector",
            vector == Some(SHA256_ABC),
            if vector == Some(SHA256_ABC) { "vector matches" } else { "vector mismatch" },
        ),
        check(
            "Receipt chain",
            chain_ok,
            if chain_ok { "chain verifies" } else { "chain does not verify" },
        ),
    ]
}

/// Run the four checks and compute the score and the verification digest.
pub fn verify(
    spec: &str,
    repo: Option<&Value>,
    vector: Option<&str>,
    chain_ok: bool,
    min_spec: u64,
) -> Verification {
    let checks = check_task(spec, repo, vector, chain_ok, min_spec);
    let passed = checks.iter().filter(|c| c.pass).count();
    let score = passed as f64 / checks.len() as f64;
    let body = json!({
        "spec": spec,
        "repo": repo,
        "settings": { "minSpec": min_spec },
        "checks": checks
            .iter()
            .map(|c| json!({"name": c.name, "pass": c.pass}))
            .collect::<Vec<_>>(),
    });
    let digest = digest(&body).unwrap_or_default();
    Verification { checks, score, passed: passed == 4, digest }
}

/// The seal gate: a seal is allowed only when all four checks passed and the
/// verification digest is the one recorded on the task. A failing or stale
/// verification is refused with the reason.
pub fn seal(verification: &Verification, expected_digest: &str) -> Result<String, String> {
    if !verification.passed {
        let failed: Vec<&str> = verification
            .checks
            .iter()
            .filter(|c| !c.pass)
            .map(|c| c.name.as_str())
            .collect();
        return Err(format!("verification failed: {}", failed.join(", ")));
    }
    if verification.digest != expected_digest {
        return Err("verification digest mismatch".into());
    }
    Ok(verification.digest.clone())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn repo() -> Value {
        json!({"id": "repo-1", "name": "reference-workspace", "head": "0000"})
    }

    #[test]
    fn all_four_checks_pass() {
        let v = verify(
            "Verify the receipt chain and seal the task.",
            Some(&repo()),
            Some(SHA256_ABC),
            true,
            DEFAULT_MIN_SPEC,
        );
        assert!(v.passed);
        assert_eq!(v.checks.len(), 4);
        assert_eq!(v.score, 1.0);
        assert_eq!(v.digest.len(), 64);
    }

    #[test]
    fn a_short_spec_fails_the_first_check() {
        let v = verify("short", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        assert!(!v.passed);
        assert!(!v.checks[0].pass);
        assert_eq!(v.score, 0.75);
    }

    #[test]
    fn a_wrong_vector_and_a_missing_repo_are_reported() {
        let v = verify("A sufficiently long task specification text.", None, Some("deadbeef"), true, DEFAULT_MIN_SPEC);
        assert!(!v.passed);
        assert!(!v.checks[1].pass);
        assert!(!v.checks[2].pass);
        assert_eq!(v.score, 0.5);
    }

    #[test]
    fn the_digest_changes_with_the_spec() {
        let a = verify("First specification text, long enough.", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        let b = verify("Second specification text, long enough.", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        assert_ne!(a.digest, b.digest);
    }

    #[test]
    fn seal_accepts_a_fresh_passing_verification() {
        let v = verify("A sufficiently long task specification text.", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        assert!(seal(&v, &v.digest).is_ok());
    }

    #[test]
    fn seal_refuses_a_stale_or_failing_verification() {
        let v = verify("A sufficiently long task specification text.", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        assert!(seal(&v, "0000000000000000000000000000000000000000000000000000000000000000").is_err());
        let bad = verify("short", Some(&repo()), Some(SHA256_ABC), true, DEFAULT_MIN_SPEC);
        let err = seal(&bad, &bad.digest).unwrap_err();
        assert!(err.contains("Spec length"));
    }
}
