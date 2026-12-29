//! R7 vectors — AutoVerify and ReplayX.
//!
//! The vectors pin the digest and the verdicts of `autoverify::verify` and
//! `replayx::replay` / `replayx::branch_key`. Digests are sha256 over the
//! canonical JSON of the same body the module hashes.

use anl_policy_evidence::autoverify;
use anl_policy_evidence::replayx;
use serde_json::Value;

const AV: &str = include_str!("../../tests/autoverify-vectors.json");
const RX: &str = include_str!("../../tests/replayx-vectors.json");

#[test]
fn autoverify_vectors_match() {
    let d: Value = serde_json::from_str(AV).unwrap();
    let rows = d["rows"].as_array().expect("autoverify rows");
    assert_eq!(rows.len(), 5);

    for r in rows {
        let name = r["name"].as_str().unwrap_or("");
        let spec = r["spec"].as_str().unwrap();
        let repo = r.get("repo").filter(|v| !v.is_null());
        let vector = r["vector"].as_str();
        let chain_ok = r["chainOk"].as_bool().unwrap();
        let min_spec = r["minSpec"].as_u64().unwrap();

        let v = autoverify::verify(spec, repo, vector, chain_ok, min_spec);
        let e = &r["expect"];

        assert_eq!(v.score, e["score"].as_f64().unwrap(), "score: {name}");
        assert_eq!(v.passed, e["passed"].as_bool().unwrap(), "passed: {name}");
        assert_eq!(v.digest, e["digest"].as_str().unwrap(), "digest: {name}");

        let failed: Vec<&str> = v
            .checks
            .iter()
            .filter(|c| !c.pass)
            .map(|c| c.name.as_str())
            .collect();
        let expected_failed: Vec<&str> = e["failed"]
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x.as_str().unwrap())
            .collect();
        assert_eq!(failed, expected_failed, "failed checks: {name}");
    }
}

#[test]
fn replayx_vectors_match() {
    let d: Value = serde_json::from_str(RX).unwrap();
    let rows = d["rows"].as_array().expect("replayx rows");
    assert_eq!(rows.len(), 5);

    for r in rows {
        let name = r["name"].as_str().unwrap_or("");
        let capture = &r["capture"];
        let threshold = r["threshold"].as_f64();
        let cap_present = r["capPresent"].as_bool();

        let out = replayx::replay(capture, threshold, cap_present).unwrap();
        let e = &r["expect"];

        assert_eq!(out.allow, e["allow"].as_bool().unwrap(), "allow: {name}");
        assert_eq!(out.reason, e["reason"].as_str().unwrap(), "reason: {name}");
        assert_eq!(out.changed, e["changed"].as_bool().unwrap(), "changed: {name}");

        let key = replayx::branch_key(
            capture,
            r["threshold"].as_i64().unwrap_or(0),
            r["delta"].as_i64().unwrap(),
            cap_present.unwrap_or(true),
        );
        assert_eq!(key, e["branchKey"].as_str().unwrap(), "branchKey: {name}");
    }
}
