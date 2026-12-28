use serde_json::{json, Value};
use std::{
    collections::{HashMap, HashSet},
    time::{Duration, Instant},
};

pub const HANDSHAKE_MS: u64 = 15000;
pub const REQUEST_MS: u64 = 45000;
pub const MAX_TURN: Duration = Duration::from_secs(60 * 30);
pub const MAX_FRAME: usize = 8 * 1024 * 1024;
pub const MAX_TEXT: usize = 64 * 1024;

pub fn request(id: u64, method: &str, params: Value) -> Value {
    json!({"id":id,"method":method,"params":params})
}
pub fn initialize() -> Value {
    request(
        1,
        "initialize",
        json!({"clientInfo":{"name":"mate","title":"Mate","version":env!("CARGO_PKG_VERSION")},"capabilities":{"experimentalApi":false}}),
    )
}
pub fn initialized() -> Value {
    json!({"method":"initialized"})
}
pub fn thread_request(
    root: &str,
    thread_id: Option<&str>,
    model: Option<&str>,
    writable: bool,
) -> Value {
    let mut params = json!({"cwd":root,"approvalPolicy":"on-request","approvalsReviewer":"user","sandbox":if writable{"workspace-write"}else{"read-only"}});
    if let Some(m) = model {
        params["model"] = json!(m)
    }
    if let Some(id) = thread_id {
        params["threadId"] = json!(id);
        params["excludeTurns"] = json!(false);
        request(2, "thread/resume", params)
    } else {
        params["ephemeral"] = json!(false);
        request(2, "thread/start", params)
    }
}
pub fn turn_request(
    root: &str,
    thread_id: &str,
    prompt: &str,
    writable: bool,
    model: Option<&str>,
    effort: Option<&str>,
) -> Value {
    let policy = if writable {
        json!({"type":"workspaceWrite","networkAccess":false,"writableRoots":[root],"excludeSlashTmp":true,"excludeTmpdirEnvVar":true})
    } else {
        json!({"type":"readOnly","networkAccess":false})
    };
    let mut params = json!({"threadId":thread_id,"cwd":root,"input":[{"type":"text","text":prompt}],"approvalPolicy":"on-request","approvalsReviewer":"user","sandboxPolicy":policy});
    if let Some(model) = model {
        params["model"] = json!(model);
    }
    if let Some(effort) = effort {
        params["effort"] = json!(effort);
    }
    request(3, "turn/start", params)
}
pub fn interrupt(thread: &str, turn: &str) -> Value {
    request(
        4,
        "turn/interrupt",
        json!({"threadId":thread,"turnId":turn}),
    )
}
pub fn model_list() -> Value {
    request(2, "model/list", json!({"limit":100,"includeHidden":false}))
}
pub fn thread_read(thread_id: &str) -> Value {
    request(
        2,
        "thread/read",
        json!({"threadId":thread_id,"includeTurns":true}),
    )
}
pub fn error_response(id: &Value) -> Value {
    json!({"id":id,"error":{"code":-32601,"message":"Request not supported by Mate; permission not granted"}})
}
pub fn rpc_id(id: &Value) -> bool {
    id.is_string() || id.is_i64() || id.is_u64()
}
pub fn clip(s: &str, limit: usize) -> String {
    s.chars().take(limit).collect()
}
#[derive(Clone, Debug, serde::Serialize)]
pub struct Approval {
    pub token: String,
    pub method: String,
    pub details: String,
    pub allow: bool,
}
struct Pending {
    id: Value,
    method: String,
    started: Instant,
    allow: bool,
}
#[derive(Default)]
pub struct ApprovalBook {
    pending: HashMap<String, Pending>,
    serial: u64,
    items: HashMap<String, (String, bool)>,
}
impl ApprovalBook {
    pub fn note_item(&mut self, item: &Value) {
        if let (Some(id), Some(kind)) = (item["id"].as_str(), item["type"].as_str()) {
            if kind == "fileChange" && self.items.len() < 128 && item["changes"].is_array() {
                let raw = item["changes"].to_string();
                let complete = raw.chars().count() <= 10000;
                self.items
                    .insert(id.to_string(), (clip(&raw, 10000), complete));
            }
        }
    }
    /// Returns a renderer event or immediate fail-closed response. Renderer tokens are not RPC ids.
    pub fn receive(&mut self, msg: &Value) -> Result<Approval, Value> {
        let id = &msg["id"];
        let method = msg["method"].as_str().unwrap_or("");
        let p = &msg["params"];
        if !rpc_id(id) {
            return Err(error_response(id));
        }
        let mut detail = String::new();
        let mut allow = false;
        if method == "item/commandExecution/requestApproval" {
            if let Some(cmd) = p["command"].as_str().filter(|s| !s.is_empty()) {
                detail.push_str(&format!(
                    "Command:\n{}\nWorking directory: {}\n",
                    clip(cmd, 5000),
                    p["cwd"].as_str().unwrap_or("Not provided")
                ));
                allow = cmd.chars().count() <= 5000
                    && p["cwd"]
                        .as_str()
                        .is_some_and(|v| !v.is_empty() && v.chars().count() <= 1024);
                if !allow {
                    detail.push_str(
                        "Command or working directory incomplete; only decline is permitted.\n",
                    )
                }
            }
            if let Some(host) = p["networkApprovalContext"]["host"].as_str() {
                detail.push_str(&format!("Network host: {host}\n")); // host alone does not authorize arbitrary command
            }
            if p["kind"] == "writeStdin" {
                allow = false;
                detail.push_str("Interactive stdin escalation is not supported in this version.\n")
            }
        } else if method == "item/fileChange/requestApproval" {
            if let Some((changes, complete)) =
                p["itemId"].as_str().and_then(|key| self.items.get(key))
            {
                detail.push_str(&format!("Files / changes:\n{changes}\n"));
                allow = *complete;
                if !allow {
                    detail.push_str("Diff exceeds display limit; only decline is permitted.\n")
                }
            }
            if let Some(root) = p["grantRoot"].as_str() {
                detail.push_str(&format!("Requested root: {root}\n"));
                allow = false;
            }
        } else if method == "item/permissions/requestApproval" {
            detail.push_str(&format!(
                "Requested permission profile (not grantable in Mate alpha): {}\n",
                clip(&p["permissions"].to_string(), 4000)
            ));
        } else {
            return Err(error_response(id));
        }
        if let Some(reason) = p["reason"].as_str() {
            detail.push_str(&format!("Reason: {}", clip(reason, 4000)))
        }
        if detail.trim().is_empty() {
            detail = "Provider did not provide enough detail. Only decline is available.".into()
        }
        if self.pending.len() >= 8 {
            return Err(deny(id, method, "decline"));
        }
        // Never add a duplicate server request ID to the active approvals.
        if self.pending.values().any(|e| e.id == *id) {
            return Err(error_response(id));
        }
        self.serial += 1;
        let token = format!("approval-{}", self.serial);
        self.pending.insert(
            token.clone(),
            Pending {
                id: id.clone(),
                method: method.into(),
                started: Instant::now(),
                allow,
            },
        );
        Ok(Approval {
            token,
            method: method.into(),
            details: detail,
            allow,
        })
    }
    pub fn decide(&mut self, token: &str, decision: &str) -> Option<Value> {
        let pending = self.pending.get(token)?;
        if !matches!(decision, "accept" | "decline" | "cancel")
            || (decision == "accept" && !pending.allow)
        {
            return None;
        }
        let pending = self.pending.remove(token)?;
        Some(deny(&pending.id, &pending.method, decision))
    }
    pub fn expire(&mut self, now: Instant) -> Vec<(String, Value)> {
        let tokens = self
            .pending
            .iter()
            .filter(|(_, p)| now.duration_since(p.started) >= Duration::from_secs(120))
            .map(|(t, _)| t.clone())
            .collect::<Vec<_>>();
        tokens
            .into_iter()
            .filter_map(|t| self.decide(&t, "decline").map(|v| (t, v)))
            .collect()
    }
    pub fn decline_all(&mut self) -> Vec<(String, Value)> {
        let ts = self.pending.keys().cloned().collect::<Vec<_>>();
        ts.into_iter()
            .filter_map(|t| self.decide(&t, "decline").map(|v| (t, v)))
            .collect()
    }
}
fn deny(id: &Value, method: &str, decision: &str) -> Value {
    if method == "item/permissions/requestApproval" {
        json!({"id":id,"result":{"permissions":{},"scope":"turn"}})
    } else {
        json!({"id":id,"result":{"decision":decision}})
    }
}
#[derive(Default)]
pub struct Messages {
    streamed: HashSet<String>,
}
impl Messages {
    pub fn delta(&mut self, p: &Value) -> Option<(String, String)> {
        let id = p["itemId"].as_str()?;
        let delta = p["delta"].as_str()?;
        if id.len() > 256 || self.streamed.len() >= 256 && !self.streamed.contains(id) {
            return None;
        }
        self.streamed.insert(id.into());
        Some((id.into(), clip(delta, MAX_TEXT)))
    }
    pub fn completed(&mut self, item: &Value) -> Option<(String, String)> {
        if item["type"] != "agentMessage" {
            return None;
        }
        let id = item["id"].as_str()?;
        let text = item["text"].as_str()?;
        if id.len() > 256 {
            return None;
        }
        // Full final text replaces its streamed item, preventing duplicated output.
        self.streamed.remove(id);
        Some((id.into(), clip(text, MAX_TEXT)))
    }
}
pub fn history(response: &Value) -> Vec<(String, String)> {
    let mut out = vec![];
    if let Some(turns) = response["thread"]["turns"].as_array() {
        for turn in turns.iter().rev().take(20).rev() {
            if let Some(items) = turn["items"].as_array() {
                for item in items.iter().take(80) {
                    if item["type"] == "agentMessage" {
                        if let Some(t) = item["text"].as_str() {
                            out.push(("message".into(), clip(t, MAX_TEXT)))
                        }
                    }
                    if item["type"] == "userMessage" {
                        if let Some(c) = item["content"].as_array() {
                            let text = c
                                .iter()
                                .filter(|v| v["type"] == "text")
                                .filter_map(|v| v["text"].as_str())
                                .collect::<Vec<_>>()
                                .join("\n");
                            if !text.is_empty() {
                                out.push(("user".into(), clip(&text, MAX_TEXT)))
                            }
                        }
                    }
                }
            }
        }
    }
    if out.len() > 60 {
        out.drain(..out.len() - 60);
    }
    out
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn schema_and_sandbox() {
        let a = initialize();
        assert_eq!(a["method"], "initialize");
        let t = thread_request("root", Some("t"), None, false);
        assert_eq!(t["method"], "thread/resume");
        assert_eq!(t["params"]["approvalPolicy"], "on-request");
        assert_eq!(t["params"]["approvalsReviewer"], "user");
        let r = turn_request("root", "t", "prompt", false, Some("model-a"), Some("high"));
        assert_eq!(r["params"]["sandboxPolicy"]["type"], "readOnly");
        assert_eq!(r["params"]["model"], "model-a");
        assert_eq!(r["params"]["effort"], "high");
        let w = turn_request("root", "t", "prompt", true, None, None);
        assert_eq!(w["params"]["sandboxPolicy"]["writableRoots"][0], "root");
        assert_eq!(w["params"]["sandboxPolicy"]["networkAccess"], false);
        assert_eq!(interrupt("t", "u")["params"]["turnId"], "u");
        assert_eq!(thread_read("t")["params"]["threadId"], "t");
    }
    #[test]
    fn native_approval_ids_stale_and_decline() {
        let mut b = ApprovalBook::default();
        let msg = json!({"id":"server-17","method":"item/commandExecution/requestApproval","params":{"command":"echo safe","cwd":"root","reason":"outside scope"}});
        let a = b.receive(&msg).unwrap();
        assert!(a.allow);
        let v = b.decide(&a.token, "decline").unwrap();
        assert_eq!(v["id"], "server-17");
        assert_eq!(v["result"]["decision"], "decline");
        assert!(b.decide(&a.token, "accept").is_none());
        let c=b.receive(&json!({"id":72,"method":"item/commandExecution/requestApproval","params":{"command":"echo ok","cwd":"root"}})).unwrap();
        assert_eq!(b.decide(&c.token, "accept").unwrap()["id"], 72);
    }
    #[test]
    fn fail_closed_missing_diff_unknown_and_permissions() {
        let mut b = ApprovalBook::default();
        let a=b.receive(&json!({"id":1,"method":"item/fileChange/requestApproval","params":{"itemId":"not-seen"}})).unwrap();
        assert!(!a.allow);
        assert!(b.decide(&a.token, "accept").is_none());
        assert_eq!(
            b.decide(&a.token, "decline").unwrap()["result"]["decision"],
            "decline"
        );
        let p=b.receive(&json!({"id":2,"method":"item/permissions/requestApproval","params":{"permissions":{"network":{}}}})).unwrap();
        assert!(!p.allow);
        assert_eq!(
            b.decide(&p.token, "decline").unwrap()["result"]["permissions"],
            json!({})
        );
        assert!(b
            .receive(&json!({"id":3,"method":"account/chatgptAuthTokens/refresh"}))
            .is_err());
    }
    #[test]
    fn timeout_and_process_scoping() {
        let mut a = ApprovalBook::default();
        let x=a.receive(&json!({"id":99,"method":"item/commandExecution/requestApproval","params":{"command":"echo test"}})).unwrap();
        let b = ApprovalBook::default();
        assert!(b.pending.is_empty());
        assert_eq!(
            a.expire(Instant::now() + Duration::from_secs(121))[0].0,
            x.token
        );
        assert!(a.decide(&x.token, "accept").is_none());
    }
    #[test]
    fn replay_deltas_and_completion() {
        let mut m = Messages::default();
        assert_eq!(
            m.delta(&json!({"itemId":"x","delta":"Hello"})).unwrap().1,
            "Hello"
        );
        assert_eq!(
            m.completed(&json!({"id":"x","type":"agentMessage","text":"Hello world"}))
                .unwrap()
                .1,
            "Hello world"
        );
        assert!(m
            .completed(&json!({"id":"y","type":"commandExecution"}))
            .is_none());
    }
}
