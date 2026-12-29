//! R8 — Bugython: the scope lock for authorized local static review.
//!
//! Phase R8 of the Ultimate 7.0 MAX blueprint. A hunt runs only inside an
//! authorized scope: one use, time-bound, bound to one program and one target,
//! and limited to the three kinds Bugython may authorize. A hunt without a
//! scope is a DENY. Nothing here executes code, opens a socket or starts a
//! process — the module is the lock, not the scanner.

use serde::{Deserialize, Serialize};

/// The three scope kinds Bugython may authorize.
pub const SCOPE_KINDS: [&str; 3] = ["reference-workspace", "local-artifact", "local-policy"];

/// An authorization to run one hunt against one local target.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Scope {
    pub id: String,
    /// The program the scope was issued for.
    pub program: String,
    /// One of [`SCOPE_KINDS`].
    pub kind: String,
    /// The local target the hunt may touch.
    pub target: String,
    /// Expiry in epoch milliseconds.
    pub expires_at: i64,
    /// One-use: set by [`consume`] when the hunt starts.
    #[serde(default)]
    pub used: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Decision {
    pub allow: bool,
    pub reason: String,
    pub checks: Vec<String>,
}

fn deny(checks: Vec<String>) -> Decision {
    let reason = checks
        .first()
        .cloned()
        .unwrap_or_else(|| "Scope denied".to_string());
    Decision { allow: false, reason, checks }
}

/// Check a scope against a program, a target and the current time (epoch ms).
/// Every rule is fail-closed: a missing field, an unknown kind or a stale
/// timestamp is a DENY.
pub fn check_scope(
    scope: Option<&Scope>,
    program: &str,
    target: &str,
    now_ms: i64,
) -> Decision {
    let mut checks: Vec<String> = Vec::new();

    let Some(s) = scope else {
        return deny(vec!["Missing authorized scope".to_string()]);
    };

    if s.program != program {
        checks.push("Scope belongs to another program".to_string());
    }
    if !SCOPE_KINDS.contains(&s.kind.as_str()) {
        checks.push("Unknown scope kind".to_string());
    }
    if s.target != target {
        checks.push("Scope target mismatch".to_string());
    }
    if s.expires_at <= now_ms {
        checks.push("Scope expired".to_string());
    }
    if s.used {
        checks.push("Scope already used".to_string());
    }

    if checks.is_empty() {
        Decision {
            allow: true,
            reason: "Authorized scope for this program, target and time".to_string(),
            checks,
        }
    } else {
        deny(checks)
    }
}

/// Start a hunt: check the scope and, when allowed, mark it used (one use).
pub fn consume(
    scope: &mut Scope,
    program: &str,
    target: &str,
    now_ms: i64,
) -> Decision {
    let decision = check_scope(Some(scope), program, target, now_ms);
    if decision.allow {
        scope.used = true;
    }
    decision
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scope() -> Scope {
        Scope {
            id: "scope-1".into(),
            program: "lab-audit".into(),
            kind: "reference-workspace".into(),
            target: "workspace:ws-1".into(),
            expires_at: 1_900_000_000_000,
            used: false,
        }
    }

    #[test]
    fn a_fresh_scope_allows_the_hunt() {
        let s = scope();
        let d = check_scope(Some(&s), "lab-audit", "workspace:ws-1", 1_800_000_000_000);
        assert!(d.allow, "{:?}", d.checks);
    }

    #[test]
    fn no_scope_is_a_deny() {
        let d = check_scope(None, "lab-audit", "workspace:ws-1", 1_800_000_000_000);
        assert!(!d.allow);
        assert_eq!(d.reason, "Missing authorized scope");
    }

    #[test]
    fn an_expired_scope_is_denied() {
        let s = scope();
        let d = check_scope(Some(&s), "lab-audit", "workspace:ws-1", 1_900_000_000_001);
        assert!(!d.allow);
        assert!(d.checks.iter().any(|c| c == "Scope expired"));
    }

    #[test]
    fn another_program_or_target_is_denied() {
        let s = scope();
        let a = check_scope(Some(&s), "other-program", "workspace:ws-1", 1_800_000_000_000);
        assert!(!a.allow);
        assert!(a.checks.iter().any(|c| c == "Scope belongs to another program"));
        let b = check_scope(Some(&s), "lab-audit", "workspace:ws-2", 1_800_000_000_000);
        assert!(!b.allow);
        assert!(b.checks.iter().any(|c| c == "Scope target mismatch"));
    }

    #[test]
    fn an_unknown_scope_kind_is_denied() {
        let mut s = scope();
        s.kind = "network-scan".into();
        let d = check_scope(Some(&s), "lab-audit", "workspace:ws-1", 1_800_000_000_000);
        assert!(!d.allow);
        assert!(d.checks.iter().any(|c| c == "Unknown scope kind"));
    }

    #[test]
    fn a_scope_is_one_use() {
        let mut s = scope();
        let first = consume(&mut s, "lab-audit", "workspace:ws-1", 1_800_000_000_000);
        assert!(first.allow);
        assert!(s.used);
        let second = consume(&mut s, "lab-audit", "workspace:ws-1", 1_800_000_000_000);
        assert!(!second.allow);
        assert!(second.checks.iter().any(|c| c == "Scope already used"));
    }
}
