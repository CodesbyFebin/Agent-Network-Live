//! anl-policy — the fail-closed policy engine and execution path.
//!
//! Phase R1 of the Ultimate 7.0 MAX blueprint. The 14 check strings and their
//! order are identical to the TypeScript kernel (`kernel-skeleton/src/policy.ts`).

use anl_core::{append_receipt, date_ok, digest, hash, valid_hex, Receipt};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::BTreeMap;

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub trust: f64,
    pub max_risk: f64,
    pub required_checks: u64,
    pub min_spec: u64,
    pub local_only: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            trust: 70.0,
            max_risk: 60.0,
            required_checks: 4,
            min_spec: 20,
            local_only: true,
        }
    }
}

/// A workspace: the envelope plus the 50 collections (any remaining top-level
/// key whose value is an array of records).
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct Workspace {
    #[serde(default)]
    pub schema: u64,
    pub workspace: String,
    #[serde(default)]
    pub revision: u64,
    #[serde(default)]
    pub settings: Settings,
    #[serde(default)]
    pub receipts: Vec<Receipt>,
    #[serde(flatten)]
    pub collections: BTreeMap<String, Vec<Value>>,
}

impl Workspace {
    pub fn new(id: &str) -> Workspace {
        Workspace {
            schema: 1,
            workspace: id.to_string(),
            revision: 0,
            settings: Settings::default(),
            receipts: Vec::new(),
            collections: BTreeMap::new(),
        }
    }

    pub fn list(&self, collection: &str) -> &[Value] {
        self.collections
            .get(collection)
            .map(|v| v.as_slice())
            .unwrap_or(&[])
    }

    pub fn find(&self, collection: &str, id: &str) -> Option<&Value> {
        self.list(collection)
            .iter()
            .find(|r| r.get("id").and_then(|v| v.as_str()) == Some(id))
    }

    pub fn find_mut(&mut self, collection: &str, id: &str) -> Option<&mut Value> {
        self.collections
            .get_mut(collection)
            .and_then(|list| list.iter_mut().find(|r| r.get("id").and_then(|v| v.as_str()) == Some(id)))
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Query {
    pub agent: String,
    pub tool: String,
    pub cap: String,
    pub input: String,
    #[serde(default)]
    pub context: Option<String>,
    #[serde(default)]
    pub skill: Option<String>,
    #[serde(default)]
    pub approval: Option<String>,
    #[serde(default)]
    pub bearer: Option<String>,
    #[serde(default)]
    pub require_key: bool,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Decision {
    pub ok: bool,
    pub operation: String,
    pub checks: Vec<String>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ExecutionResult {
    pub status: String,
    pub output: String,
    pub checks: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub receipt: Option<Receipt>,
}

fn text(v: Option<&Value>, key: &str) -> String {
    v.and_then(|x| x.get(key))
        .and_then(|x| x.as_str())
        .unwrap_or("")
        .to_string()
}

fn flag(v: Option<&Value>, key: &str) -> bool {
    v.and_then(|x| x.get(key)).and_then(|x| x.as_bool()).unwrap_or(false)
}

fn number(v: Option<&Value>, key: &str) -> Option<f64> {
    v.and_then(|x| x.get(key)).and_then(|x| x.as_f64())
}

fn in_future(ts: &str) -> bool {
    // ISO-8601 UTC strings compare lexicographically when the shape is the same.
    date_ok(ts) && ts > anl_core::now_iso().as_str()
}

/// The 14 fail-closed checks. Never panics on a bad query: a missing record is
/// simply a failed check.
pub fn policy(s: &Workspace, q: &Query) -> Decision {
    let mut checks: Vec<String> = Vec::new();

    let agent = s.find("agents", &q.agent);
    let tool = s.find("tools", &q.tool);
    let cap = s.find("caps", &q.cap);
    let contract = cap.and_then(|c| s.find("contracts", &text(Some(c), "contract")));
    let op = text(tool, "operation");

    if agent.map(|a| text(Some(a), "status") == "active") != Some(true) {
        checks.push("Unknown or inactive agent".into());
    }
    if tool.map(|t| text(Some(t), "status") == "active") != Some(true) {
        checks.push("Unknown or inactive tool".into());
    }
    if cap.map(|c| text(Some(c), "status") == "active") != Some(true) {
        checks.push("Missing or revoked capability".into());
    }

    let contract_ok = match (contract, agent, tool) {
        (Some(k), Some(a), Some(t)) => {
            text(Some(k), "status") == "active"
                && text(Some(k), "agent") == text(Some(a), "id")
                && text(Some(k), "tool") == text(Some(t), "id")
                && text(Some(k), "scope") == op
        }
        _ => false,
    };
    if !contract_ok {
        checks.push("Contract binding mismatch".into());
    }

    let binding_ok = match (agent, tool, cap) {
        (Some(a), Some(t), Some(c)) => {
            text(Some(c), "agent") == text(Some(a), "id")
                && text(Some(c), "tool") == text(Some(t), "id")
                && text(Some(c), "scope") == op
                && a.get("caps")
                    .and_then(|x| x.as_array())
                    .map(|caps| caps.iter().any(|x| x.as_str() == Some(op.as_str())))
                    .unwrap_or(false)
        }
        _ => false,
    };
    if !binding_ok {
        checks.push("Capability binding or scope mismatch".into());
    }

    let cap_valid = match cap {
        Some(c) => {
            let expiry = text(Some(c), "expiry");
            let remaining = number(Some(c), "remaining").unwrap_or(0.0);
            date_ok(&expiry) && in_future(&expiry) && remaining > 0.0 && remaining.fract() == 0.0
        }
        None => false,
    };
    if !cap_valid {
        checks.push("Expired capability or exhausted quota".into());
    }

    let drift_ok = match (tool, cap) {
        (Some(t), Some(c)) => {
            let approved = text(Some(t), "approved");
            match t.get("artifact") {
                Some(artifact) => match digest(artifact) {
                    Ok(d) => valid_hex(&approved) && d == approved && text(Some(c), "fingerprint") == approved,
                    Err(_) => false,
                },
                None => false,
            }
        }
        _ => false,
    };
    if !drift_ok {
        checks.push("Observed tool artifact drift".into());
    }

    let trust = number(agent, "trust").unwrap_or(-1.0);
    if trust < s.settings.trust {
        checks.push("Insufficient principal trust".into());
    }

    if let Some(ctx_id) = q.context.as_ref().filter(|c| !c.is_empty()) {
        let ctx = s.find("contexts", ctx_id);
        let ok = ctx.map(|c| text(Some(c), "status") == "active" && flag(Some(c), "valid")) == Some(true);
        if !ok {
            checks.push("Quarantined or invalid context".into());
        }
    }

    if let Some(skill_id) = q.skill.as_ref().filter(|c| !c.is_empty()) {
        let sk = s.find("skills", skill_id);
        let ok = match sk {
            Some(k) => {
                let locked = flag(Some(k), "locked");
                let validated = flag(Some(k), "validated");
                let manifest_digest = k.get("manifest").and_then(|m| digest(m).ok()).unwrap_or_default();
                locked && validated && manifest_digest == text(Some(k), "digest")
            }
            None => false,
        };
        if !ok {
            checks.push("Unlocked, unvalidated or changed skill".into());
        }
    }

    if op == "note" {
        let binding = format!("{}:{}:note", q.agent, q.tool);
        let ok = match q.approval.as_ref().filter(|a| !a.is_empty()) {
            Some(ap_id) => match s.find("approvals", ap_id) {
                Some(ap) => {
                    text(Some(ap), "status") == "accepted"
                        && date_ok(&text(Some(ap), "expiry"))
                        && in_future(&text(Some(ap), "expiry"))
                        && text(Some(ap), "binding") == binding
                }
                None => false,
            },
            None => false,
        };
        if !ok {
            checks.push("Human approval required for irreversible action".into());
        }
    }

    let revoked = s.list("revocations").iter().any(|r| {
        flag(Some(r), "active")
            && (text(Some(r), "target") == q.agent
                || text(Some(r), "target") == q.tool
                || text(Some(r), "target") == q.cap)
    });
    if revoked {
        checks.push("Target revoked".into());
    }

    if q.require_key {
        let bearer = q.bearer.clone().unwrap_or_default();
        let ok = !bearer.is_empty()
            && s.list("keys").iter().any(|k| {
                text(Some(k), "hash") == hash(&bearer)
                    && text(Some(k), "status") == "active"
                    && date_ok(&text(Some(k), "expiry"))
                    && in_future(&text(Some(k), "expiry"))
            });
        if !ok {
            checks.push("Missing or invalid local bearer key".into());
        }
    }

    // ChainReact: the last two captured operations against the enabled rules.
    let replays = s.list("replays");
    let recent: Vec<String> = replays
        .iter()
        .rev()
        .take(2)
        .collect::<Vec<_>>()
        .into_iter()
        .rev()
        .map(|r| {
            let tool_id = r
                .get("request")
                .and_then(|q2| q2.get("tool"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            text(s.find("tools", tool_id), "operation")
        })
        .filter(|x| !x.is_empty())
        .collect();
    let chain_hit = s.list("chainRules").iter().any(|rule| {
        if !flag(Some(rule), "enabled") {
            return false;
        }
        let first = text(Some(rule), "first");
        let second = text(Some(rule), "second");
        recent.len() >= 2 && recent[recent.len() - 2] == first && recent[recent.len() - 1] == second
    });
    if chain_hit {
        checks.push("ChainReact: prohibited effect sequence".into());
    }

    Decision {
        ok: checks.is_empty(),
        operation: op,
        checks,
    }
}

fn sanitized(q: &Query) -> Query {
    let mut c = q.clone();
    if c.bearer.as_ref().map(|b| !b.is_empty()).unwrap_or(false) {
        c.bearer = Some("***".to_string());
    }
    c
}

/// Evaluate, then execute the reference operation. Writes a receipt either way.
pub fn execute(s: &mut Workspace, q: &Query) -> ExecutionResult {
    let decision = policy(s, q);
    let request = serde_json::to_value(sanitized(q)).unwrap_or(Value::Null);

    if !decision.ok {
        let receipt = append_receipt(
            &mut s.receipts,
            &s.workspace.clone(),
            "gateway.denied",
            json!({ "request": request, "checks": decision.checks }),
        )
        .ok();
        return ExecutionResult {
            status: "DENY".into(),
            output: String::new(),
            checks: decision.checks,
            receipt,
        };
    }

    let output = match decision.operation.as_str() {
        "hash" => hash(&q.input),
        "read" => q
            .context
            .as_ref()
            .and_then(|id| s.find("contexts", id))
            .map(|c| text(Some(c), "body"))
            .unwrap_or_default(),
        "note" => {
            let note = json!({
                "id": anl_core::id(),
                "created": anl_core::now_iso(),
                "text": q.input.chars().take(2000).collect::<String>(),
                "source": "gateway"
            });
            s.collections.entry("notes".into()).or_default().push(note);
            "note recorded".to_string()
        }
        // `calculate` and `read` variants are completed in anl-autoverify (phase R7).
        _ => String::new(),
    };

    if let Some(cap) = s.find_mut("caps", &q.cap) {
        if let Some(remaining) = cap.get_mut("remaining").and_then(|v| v.as_f64()) {
            let next = (remaining - 1.0).max(0.0);
            cap["remaining"] = json!(next);
        }
    }

    let receipt = append_receipt(
        &mut s.receipts,
        &s.workspace.clone(),
        "gateway.allow",
        json!({ "request": request, "operation": decision.operation, "checks": decision.checks }),
    )
    .ok();

    ExecutionResult {
        status: "ALLOW".into(),
        output,
        checks: decision.checks,
        receipt,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn workspace() -> Workspace {
        let artifact = json!({"operation": "hash", "name": "reference.hash", "description": "hash"});
        let approved = digest(&artifact).unwrap();
        let mut w = Workspace::new("ws-1");
        w.collections.insert(
            "agents".into(),
            vec![json!({"id": "a1", "name": "SENTINEL", "role": "auditor", "caps": ["hash"], "trust": 94, "latency": 60, "load": 10, "status": "active"})],
        );
        w.collections.insert(
            "tools".into(),
            vec![json!({"id": "t1", "name": "reference.hash", "operation": "hash", "description": "hash", "artifact": artifact, "approved": approved, "status": "active"})],
        );
        w.collections.insert(
            "contracts".into(),
            vec![json!({"id": "k1", "name": "c", "agent": "a1", "tool": "t1", "scope": "hash", "status": "active"})],
        );
        w.collections.insert(
            "caps".into(),
            vec![json!({"id": "c1", "agent": "a1", "tool": "t1", "contract": "k1", "scope": "hash", "fingerprint": approved, "expiry": "2099-01-01T00:00:00Z", "nonce": "n1", "remaining": 10, "status": "active"})],
        );
        w
    }

    fn query() -> Query {
        Query {
            agent: "a1".into(),
            tool: "t1".into(),
            cap: "c1".into(),
            input: "abc".into(),
            ..Default::default()
        }
    }

    #[test]
    fn baseline_allows() {
        let w = workspace();
        let d = policy(&w, &query());
        assert!(d.ok, "checks: {:?}", d.checks);
        assert_eq!(d.operation, "hash");
    }

    #[test]
    fn unknown_agent_is_denied() {
        let w = workspace();
        let mut q = query();
        q.agent = "nope".into();
        let d = policy(&w, &q);
        assert!(!d.ok);
        assert!(d.checks.iter().any(|c| c == "Unknown or inactive agent"));
    }

    #[test]
    fn drifted_artifact_is_denied() {
        let mut w = workspace();
        if let Some(tool) = w.find_mut("tools", "t1") {
            tool["artifact"]["description"] = json!("changed");
        }
        let d = policy(&w, &query());
        assert!(!d.ok);
        assert!(d.checks.iter().any(|c| c == "Observed tool artifact drift"));
    }

    #[test]
    fn execute_allows_and_writes_a_receipt() {
        let mut w = workspace();
        let r = execute(&mut w, &query());
        assert_eq!(r.status, "ALLOW");
        assert_eq!(r.output, hash("abc"));
        assert_eq!(w.receipts.len(), 1);
        assert!(anl_core::verify_ledger(&w.receipts, "ws-1", None).ok);
    }
}
