//! R1 parity — the policy matrix, the 14 gate-case vectors and the qualification set.
//!
//! The vectors are exported from the TypeScript kernel
//! (`kernel-skeleton/scripts/export-vectors.mjs`) into `ultimate7/tests/*.json`.
//! This test is the Rust half of the parity gate: `evaluate(Facts)` must give the
//! same allow/reason for every row.

use anl_policy_evidence::{evaluate, Facts};
use serde_json::Value;

const MATRIX: &str = include_str!("../../tests/policy-matrix.json");
const GATES: &str = include_str!("../../tests/gate-case-vectors.json");
const QUAL: &str = include_str!("../../tests/qualification-vectors.json");

#[test]
fn policy_matrix_matches_evaluate() {
    let m: Value = serde_json::from_str(MATRIX).unwrap();
    let rows = m["rows"].as_array().expect("matrix rows");
    assert_eq!(rows.len(), 14, "the TS policy has 14 fail-closed checks");

    for row in rows {
        let check = row["check"].as_str().unwrap_or("");
        let facts: Facts = serde_json::from_value(row["facts"].clone())
            .unwrap_or_else(|e| panic!("bad facts for {check}: {e}"));
        let (allow, reason) = evaluate(&facts);
        assert_eq!(
            allow,
            row["expect"]["allow"].as_bool().unwrap(),
            "allow mismatch for {check}"
        );
        assert_eq!(
            reason,
            row["expect"]["reason"].as_str().unwrap(),
            "reason mismatch for {check}"
        );
    }

    let baseline: Facts = serde_json::from_value(m["baseline"]["facts"].clone()).unwrap();
    let (allow, reason) = evaluate(&baseline);
    assert!(allow, "the baseline must be allowed");
    assert_eq!(reason, m["baseline"]["expect"]["reason"].as_str().unwrap());
}

#[test]
fn gate_case_vectors_are_complete_and_green() {
    let g: Value = serde_json::from_str(GATES).unwrap();
    let cases = g["cases"].as_array().expect("gate cases");
    assert_eq!(g["count"].as_u64().unwrap(), 14);
    assert_eq!(cases.len(), 14);

    for c in cases {
        let key = c["key"].as_str().unwrap_or("");
        assert_eq!(c["expected"], c["actual"], "verdict mismatch for {key}");
        assert!(c["pass"].as_bool().unwrap(), "gate case failed in TS: {key}");
        let gate = c["gate"].as_str().unwrap_or("");
        assert!(gate.starts_with('D'), "unexpected gate for {key}: {gate}");
        assert!(c["checks"].is_array(), "checks must be an array for {key}");
    }

    // one ALLOW baseline, every other case a DENY
    let allow = cases
        .iter()
        .filter(|c| c["expected"].as_str() == Some("ALLOW"))
        .count();
    assert_eq!(allow, 1, "exactly one gate case is the ALLOW baseline");
}

#[test]
fn qualification_vectors_all_pass() {
    let q: Value = serde_json::from_str(QUAL).unwrap();
    let checks = q["checks"].as_array().expect("qualification checks");
    assert_eq!(q["count"].as_u64().unwrap(), 8);
    assert_eq!(checks.len(), 8);
    for c in checks {
        assert!(c["pass"].as_bool().unwrap(), "qualification check failed: {}", c["name"]);
    }
}
