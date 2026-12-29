//! R7 — ReplayX: deterministic counterfactual replay of a captured decision.
//!
//! Phase R7 of the Ultimate 7.0 MAX blueprint. A replay re-evaluates a captured
//! query's facts under a different trust threshold and/or with the capability
//! removed. It has **no effects**: no receipt is written, no store is touched,
//! and the same capture always gives the same answer.

use crate::{digest, evaluate, Facts};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Replay {
    pub allow: bool,
    pub reason: String,
    /// True when the counterfactual verdict differs from the recorded one.
    pub changed: bool,
}

fn facts_of(capture: &Value) -> Result<Facts, String> {
    let f = capture.get("facts").ok_or_else(|| "capture has no facts".to_string())?;
    serde_json::from_value::<Facts>(f.clone()).map_err(|e| e.to_string())
}

fn baseline(capture: &Value) -> Result<bool, String> {
    let f = facts_of(capture)?;
    Ok(evaluate(&f).0)
}

/// Replay a captured decision under a counterfactual.
///
/// * `threshold` — a different trust bar; when the captured `trust` is below it
///   the principal no longer counts as active
/// * `cap_present` — `Some(false)` removes the capability (grant becomes invalid)
///
/// Returns the counterfactual verdict and whether it differs from the baseline.
pub fn replay(
    capture: &Value,
    threshold: Option<f64>,
    cap_present: Option<bool>,
) -> Result<Replay, String> {
    let mut f = facts_of(capture)?;
    if cap_present == Some(false) {
        f.grant_valid = false;
    }
    if let Some(t) = threshold {
        let trust = capture.get("trust").and_then(|v| v.as_f64()).unwrap_or(0.0);
        if trust < t {
            f.principal_active = false;
        }
    }
    let (allow, reason) = evaluate(&f);
    let base = baseline(capture)?;
    Ok(Replay { allow, reason: reason.to_string(), changed: allow != base })
}

/// Idempotency key of a branch study: the same capture, threshold, delta and
/// capability flag always give the same key, so a study is stored once.
/// Integers only — the canonical form refuses non-safe numbers.
pub fn branch_key(capture: &Value, threshold: i64, delta: i64, cap_present: bool) -> String {
    digest(&json!({
        "capture": capture,
        "threshold": threshold,
        "delta": delta,
        "capPresent": cap_present,
    }))
    .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn capture() -> Value {
        json!({
            "id": "cap-1",
            "trust": 94,
            "threshold": 70,
            "decision": {"allow": true, "reason": "pinned built-in / valid grant / sequence allowed"},
            "facts": {
                "principalActive": true,
                "operator": true,
                "manifestValid": true,
                "grantValid": true,
                "sequenceDenied": false
            }
        })
    }

    #[test]
    fn replay_with_no_change_matches_the_baseline() {
        let r = replay(&capture(), None, None).unwrap();
        assert!(r.allow);
        assert!(!r.changed);
    }

    #[test]
    fn removing_the_capability_denies() {
        let r = replay(&capture(), None, Some(false)).unwrap();
        assert!(!r.allow);
        assert!(r.changed);
        assert!(r.reason.contains("grant"));
    }

    #[test]
    fn a_higher_threshold_than_the_trust_denies() {
        let r = replay(&capture(), Some(99.0), None).unwrap();
        assert!(!r.allow);
        assert!(r.changed);
        assert!(r.reason.contains("principal"));
    }

    #[test]
    fn a_lower_threshold_keeps_the_allow() {
        let r = replay(&capture(), Some(50.0), None).unwrap();
        assert!(r.allow);
        assert!(!r.changed);
    }

    #[test]
    fn a_capture_without_facts_is_an_error() {
        assert!(replay(&json!({"id": "cap-2"}), None, None).is_err());
    }

    #[test]
    fn a_branch_key_is_stable_and_input_sensitive() {
        let a = branch_key(&capture(), 90, -10, false);
        let b = branch_key(&capture(), 90, -10, false);
        assert_eq!(a, b);
        assert_eq!(a.len(), 64);
        assert_ne!(a, branch_key(&capture(), 90, -10, true));
        assert_ne!(a, branch_key(&capture(), 90, -20, false));
    }
}
