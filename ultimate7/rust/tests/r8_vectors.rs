//! R8 vectors — the Bugython scope lock.
//!
//! Every row carries a scope (or null), the program, the target and the clock;
//! `check_scope` must give the same allow, reason and check list.

use anl_policy_evidence::bugython::{check_scope, Scope};
use serde_json::Value;

const BV: &str = include_str!("../../tests/bugython-scope-vectors.json");

#[test]
fn bugython_scope_vectors_match() {
    let d: Value = serde_json::from_str(BV).unwrap();
    let rows = d["rows"].as_array().expect("scope vectors");
    assert_eq!(rows.len(), 8);

    for r in rows {
        let name = r["name"].as_str().unwrap_or("");
        let scope: Option<Scope> =
            serde_json::from_value(r["scope"].clone()).unwrap_or_else(|e| panic!("scope {name}: {e}"));
        let program = r["program"].as_str().unwrap();
        let target = r["target"].as_str().unwrap();
        let now = r["now"].as_i64().unwrap();

        let out = check_scope(scope.as_ref(), program, target, now);
        let e = &r["expect"];

        assert_eq!(out.allow, e["allow"].as_bool().unwrap(), "allow: {name}");
        assert_eq!(out.reason, e["reason"].as_str().unwrap(), "reason: {name}");

        let checks: Vec<&str> = out.checks.iter().map(|s| s.as_str()).collect();
        let expected: Vec<&str> = e["checks"]
            .as_array()
            .unwrap()
            .iter()
            .map(|x| x.as_str().unwrap())
            .collect();
        assert_eq!(checks, expected, "checks: {name}");
    }
}
