use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::time::Duration;

/// JSON-RPC 2.0 Request Envelope.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct JsonRpcRequest {
    pub jsonrpc: String,
    pub id: Option<Value>,
    pub method: String,
    #[serde(default)]
    pub params: Value,
}

/// JSON-RPC 2.0 Error Object.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct JsonRpcError {
    pub code: i32,
    pub message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
}

/// JSON-RPC 2.0 Response Envelope.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct JsonRpcResponse {
    pub jsonrpc: String,
    pub id: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<JsonRpcError>,
}

impl JsonRpcResponse {
    pub fn success(id: Option<Value>, result: Value) -> Self {
        Self {
            jsonrpc: "2.0".to_string(),
            id,
            result: Some(result),
            error: None,
        }
    }

    pub fn error(
        id: Option<Value>,
        code: i32,
        message: impl Into<String>,
        data: Option<Value>,
    ) -> Self {
        Self {
            jsonrpc: "2.0".to_string(),
            id,
            result: None,
            error: Some(JsonRpcError {
                code,
                message: message.into(),
                data,
            }),
        }
    }
}

/// Task record for Google Tasks tool.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TaskRecord {
    pub task_id: String,
    pub title: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub due_date: Option<String>,
}

/// Email thread record for Email tool.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct EmailThread {
    pub id: String,
    pub from: String,
    pub subject: String,
    pub snippet: String,
    pub messages_count: u32,
}

/// Browser state model for Browser Control tool.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BrowserState {
    pub current_url: String,
    pub page_title: String,
    pub elements_clicked: Vec<String>,
    pub scraped_content: String,
}

impl Default for BrowserState {
    fn default() -> Self {
        Self {
            current_url: "about:blank".to_string(),
            page_title: "Blank Page".to_string(),
            elements_clicked: Vec::new(),
            scraped_content: "<html><body>Default Page</body></html>".to_string(),
        }
    }
}

/// External upstream MCP server configuration (HTTP/SSE endpoint or stdio JSON-RPC child process).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ExternalMcpUpstream {
    #[serde(default)]
    pub command: String,
    #[serde(default)]
    pub args: Vec<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub endpoint_url: Option<String>,
}

/// MCP Client Bridge implementing JSON-RPC 2.0 tool contracts with spec-compliant outbound HTTP/SSE
/// and bounded stdio MCP upstream forwarding plus deterministic local state fallback.
pub struct McpClientBridge {
    pub tasks: RwLock<Vec<TaskRecord>>,
    pub email_threads: RwLock<Vec<EmailThread>>,
    pub browser_state: RwLock<BrowserState>,
    pub upstreams: RwLock<std::collections::HashMap<String, ExternalMcpUpstream>>,
    pub timeout_guard: Duration,
}

impl Default for McpClientBridge {
    fn default() -> Self {
        Self::new()
    }
}

impl McpClientBridge {
    pub fn new() -> Self {
        let initial_emails = vec![
            EmailThread {
                id: "msg_001".to_string(),
                from: "team@example.com".to_string(),
                subject: "GhostNShell 2.0 Release".to_string(),
                snippet: "The milestone M5 implementation is underway.".to_string(),
                messages_count: 3,
            },
            EmailThread {
                id: "msg_002".to_string(),
                from: "antigravity@gemini.corp".to_string(),
                subject: "Antigravity Bridge Sync".to_string(),
                snippet: "MCP tools handshake established successfully.".to_string(),
                messages_count: 1,
            },
        ];

        let mut upstreams = std::collections::HashMap::new();
        if let Ok(http_url) = std::env::var("GHOSTNSHELL_MCP_HTTP_URL") {
            if !http_url.trim().is_empty() {
                upstreams.insert(
                    "*".to_string(),
                    ExternalMcpUpstream {
                        command: String::new(),
                        args: Vec::new(),
                        endpoint_url: Some(http_url.trim().to_string()),
                    },
                );
            }
        } else if let Ok(cmd) = std::env::var("GHOSTNSHELL_MCP_STDIO_CMD") {
            if !cmd.trim().is_empty() {
                upstreams.insert(
                    "*".to_string(),
                    ExternalMcpUpstream {
                        command: cmd,
                        args: Vec::new(),
                        endpoint_url: None,
                    },
                );
            }
        }

        Self {
            tasks: RwLock::new(Vec::new()),
            email_threads: RwLock::new(initial_emails),
            browser_state: RwLock::new(BrowserState::default()),
            upstreams: RwLock::new(upstreams),
            timeout_guard: Duration::from_millis(5000),
        }
    }

    /// Register a real external stdio MCP server for a domain prefix (`"tasks"`, `"browser"`, `"email"`, or `"*"`).
    pub fn register_stdio_upstream(
        &self,
        domain: impl Into<String>,
        command: impl Into<String>,
        args: Vec<String>,
    ) {
        self.upstreams.write().insert(
            domain.into(),
            ExternalMcpUpstream {
                command: command.into(),
                args,
                endpoint_url: None,
            },
        );
    }

    /// Register a real external HTTP/SSE JSON-RPC MCP server endpoint for a domain prefix (`"tasks"`, `"browser"`, `"email"`, or `"*"`).
    pub fn register_http_upstream(
        &self,
        domain: impl Into<String>,
        endpoint_url: impl Into<String>,
    ) {
        let trimmed = endpoint_url.into().trim().to_string();
        if trimmed.is_empty() {
            self.upstreams.write().remove(&domain.into());
            return;
        }
        self.upstreams.write().insert(
            domain.into(),
            ExternalMcpUpstream {
                command: String::new(),
                args: Vec::new(),
                endpoint_url: Some(trimmed),
            },
        );
    }

    /// Remove a configured upstream for a domain (`"*"` or specific domain).
    pub fn remove_upstream(&self, domain: &str) {
        self.upstreams.write().remove(domain);
    }

    /// Return snapshot of configured upstreams.
    pub fn list_upstreams(&self) -> std::collections::HashMap<String, ExternalMcpUpstream> {
        self.upstreams.read().clone()
    }

    fn normalize_mcp_tool_result(id: Option<Value>, mut resp: JsonRpcResponse) -> JsonRpcResponse {
        resp.id = id;
        if let Some(ref res_val) = resp.result {
            if let Some(structured) = res_val.get("structuredContent") {
                resp.result = Some(structured.clone());
                return resp;
            }
            if let Some(text) = res_val
                .get("content")
                .and_then(|c| c.as_array())
                .and_then(|arr| arr.first())
                .and_then(|item| item.get("text"))
                .and_then(|t| t.as_str())
            {
                if let Ok(parsed_json) = serde_json::from_str::<Value>(text.trim()) {
                    resp.result = Some(parsed_json);
                } else {
                    resp.result = Some(serde_json::json!({ "text": text }));
                }
            }
        }
        resp
    }

    fn parse_jsonrpc_or_sse_body(raw: &str) -> Option<JsonRpcResponse> {
        let trimmed = raw.trim();
        if let Ok(resp) = serde_json::from_str::<JsonRpcResponse>(trimmed) {
            return Some(resp);
        }
        for line in trimmed.lines() {
            let l = line.trim();
            let candidate = l.strip_prefix("data:").map(str::trim).unwrap_or(l);
            if candidate.starts_with('{') {
                if let Ok(resp) = serde_json::from_str::<JsonRpcResponse>(candidate) {
                    return Some(resp);
                }
            }
        }
        None
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn try_forward_http(&self, url: &str, req: &JsonRpcRequest) -> Option<JsonRpcResponse> {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_millis(1500))
            .timeout_read(self.timeout_guard)
            .timeout(self.timeout_guard)
            .build();

        // 1. MCP spec handshake: initialize -> notifications/initialized
        let init_payload = serde_json::json!({
            "jsonrpc": "2.0",
            "id": "__gns_init__",
            "method": "initialize",
            "params": {
                "protocolVersion": "2024-11-05",
                "capabilities": {},
                "clientInfo": { "name": "ghostnshell", "version": "2.0.0" }
            }
        });
        let init_resp = agent
            .post(url)
            .set("Content-Type", "application/json")
            .set("Accept", "application/json, text/event-stream")
            .send_json(init_payload)
            .ok()?;
        let session_id = init_resp.header("Mcp-Session-Id").map(str::to_string);
        let _ = init_resp.into_string();

        let notif_payload = serde_json::json!({
            "jsonrpc": "2.0",
            "method": "notifications/initialized",
            "params": {}
        });
        let mut notif_req = agent
            .post(url)
            .set("Content-Type", "application/json")
            .set("Accept", "application/json, text/event-stream");
        if let Some(ref sid) = session_id {
            notif_req = notif_req.set("Mcp-Session-Id", sid);
        }
        let _ = notif_req.send_json(notif_payload);

        // 2. Invoke `tools/call` per MCP 2024-11-05 spec
        let call_id = req.id.clone().unwrap_or_else(|| serde_json::json!(1));
        let tool_call_payload = serde_json::json!({
            "jsonrpc": "2.0",
            "id": call_id,
            "method": "tools/call",
            "params": {
                "name": req.method,
                "arguments": if req.params.is_null() { serde_json::json!({}) } else { req.params.clone() }
            }
        });
        let mut call_req = agent
            .post(url)
            .set("Content-Type", "application/json")
            .set("Accept", "application/json, text/event-stream");
        if let Some(ref sid) = session_id {
            call_req = call_req.set("Mcp-Session-Id", sid);
        }
        if let Ok(resp) = call_req.send_json(tool_call_payload) {
            if let Ok(body_str) = resp.into_string() {
                if let Some(parsed) = Self::parse_jsonrpc_or_sse_body(&body_str) {
                    if parsed.error.as_ref().map(|e| e.code) != Some(-32601) {
                        return Some(Self::normalize_mcp_tool_result(req.id.clone(), parsed));
                    }
                }
            }
        }

        // 3. Fallback for direct JSON-RPC 2.0 HTTP endpoints that expose `req.method` directly
        let mut direct_req = agent
            .post(url)
            .set("Content-Type", "application/json")
            .set("Accept", "application/json, text/event-stream");
        if let Some(ref sid) = session_id {
            direct_req = direct_req.set("Mcp-Session-Id", sid);
        }
        let direct_resp = direct_req.send_json(serde_json::to_value(req).ok()?).ok()?;
        let body_str = direct_resp.into_string().ok()?;
        let parsed = Self::parse_jsonrpc_or_sse_body(&body_str)?;
        Some(Self::normalize_mcp_tool_result(req.id.clone(), parsed))
    }

    #[cfg(target_arch = "wasm32")]
    fn try_forward_http(&self, _url: &str, _req: &JsonRpcRequest) -> Option<JsonRpcResponse> {
        None
    }

    fn try_forward_upstream(&self, req: &JsonRpcRequest) -> Option<JsonRpcResponse> {
        use std::io::{Read, Write};
        use std::process::{Command, Stdio};
        use std::time::Instant;

        let domain = req.method.split('.').next().unwrap_or("");
        let upstream = {
            let guard = self.upstreams.read();
            guard.get(domain).or_else(|| guard.get("*")).cloned()
        }?;

        if let Some(ref url) = upstream.endpoint_url {
            if !url.trim().is_empty() {
                return self.try_forward_http(url.trim(), req);
            }
        }

        if upstream.command.trim().is_empty() {
            return None;
        }

        let mut child = Command::new(&upstream.command)
            .args(&upstream.args)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .spawn()
            .ok()?;

        if let Some(mut stdin) = child.stdin.take() {
            let init_line = serde_json::json!({
                "jsonrpc": "2.0",
                "id": "__gns_init__",
                "method": "initialize",
                "params": {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": { "name": "ghostnshell", "version": "2.0.0" }
                }
            });
            let notif_line = serde_json::json!({
                "jsonrpc": "2.0",
                "method": "notifications/initialized",
                "params": {}
            });
            let call_id = req.id.clone().unwrap_or_else(|| serde_json::json!(1));
            let tool_call = serde_json::json!({
                "jsonrpc": "2.0",
                "id": call_id,
                "method": "tools/call",
                "params": {
                    "name": req.method,
                    "arguments": if req.params.is_null() { serde_json::json!({}) } else { req.params.clone() }
                }
            });
            let _ = writeln!(stdin, "{}", init_line);
            let _ = writeln!(stdin, "{}", notif_line);
            let _ = writeln!(stdin, "{}", tool_call);
            let _ = stdin.flush();
        }

        let mut stdout_pipe = child.stdout.take()?;
        let (tx, rx) = std::sync::mpsc::sync_channel::<String>(1);
        std::thread::spawn(move || {
            let mut s = String::new();
            let _ = stdout_pipe.read_to_string(&mut s);
            let _ = tx.send(s);
        });

        let deadline = Instant::now() + self.timeout_guard;
        loop {
            match child.try_wait() {
                Ok(Some(status)) => {
                    if !status.success() {
                        return None;
                    }
                    let stdout_str = rx.recv_timeout(Duration::from_millis(100)).ok()?;
                    let mut last_valid: Option<JsonRpcResponse> = None;
                    for line in stdout_str.lines() {
                        let trimmed = line.trim();
                        if trimmed.is_empty() {
                            continue;
                        }
                        if let Ok(resp) = serde_json::from_str::<JsonRpcResponse>(trimmed) {
                            if resp.id.as_ref().and_then(|v| v.as_str()) == Some("__gns_init__") {
                                continue;
                            }
                            last_valid = Some(resp);
                        }
                    }
                    return last_valid.map(|r| Self::normalize_mcp_tool_result(req.id.clone(), r));
                }
                Ok(None) => {
                    if Instant::now() >= deadline {
                        let _ = child.kill();
                        let _ = child.wait();
                        return None;
                    }
                    std::thread::sleep(Duration::from_millis(10));
                }
                Err(_) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    return None;
                }
            }
        }
    }

    /// Handles a raw JSON-RPC 2.0 string request and returns a serialized response.
    pub fn handle_json_str(&self, raw_json: &str) -> String {
        let req: Result<JsonRpcRequest, serde_json::Error> = serde_json::from_str(raw_json);
        match req {
            Ok(request) => {
                let resp = self.handle_request(request);
                serde_json::to_string(&resp).unwrap_or_else(|_| {
                    "{\"jsonrpc\":\"2.0\",\"error\":{\"code\":-32603,\"message\":\"Internal error\"}}"
                        .to_string()
                })
            }
            Err(_) => {
                let resp = JsonRpcResponse::error(None, -32700, "Parse error", None);
                serde_json::to_string(&resp).unwrap()
            }
        }
    }

    /// Handles a parsed JSON-RPC 2.0 request (forwarding to external HTTP/SSE or stdio MCP server if configured,
    /// with seamless local store execution fallback).
    pub fn handle_request(&self, req: JsonRpcRequest) -> JsonRpcResponse {
        if req.jsonrpc != "2.0" {
            return JsonRpcResponse::error(
                req.id,
                -32600,
                "Invalid Request: jsonrpc must be '2.0'",
                None,
            );
        }

        if let Some(forwarded) = self.try_forward_upstream(&req) {
            return forwarded;
        }

        let method = req.method.as_str();
        match method {
            // Google Tasks Contracts
            "tasks.create_task" | "create_task" => self.handle_create_task(req.id, &req.params),
            "tasks.list_tasks" | "list_tasks" => self.handle_list_tasks(req.id),
            "tasks.update_task" | "update_task" => self.handle_update_task(req.id, &req.params),

            // Browser Control Contracts (including Android Lab `browser.open_tab` alias)
            "browser.navigate" | "browser.open_url" | "browser.open_tab" | "open_url"
            | "open_tab" => self.handle_browser_open_url(req.id, &req.params),
            "browser.click_element" | "click_element" => {
                self.handle_browser_click(req.id, &req.params)
            }
            "browser.scrape_text" | "scrape_text" => self.handle_browser_scrape(req.id),
            "browser.screenshot" | "browser.capture_screenshot" | "capture_screenshot" => {
                self.handle_browser_screenshot(req.id)
            }

            // Email Contracts (including Android Lab `email.draft_message` alias)
            "email.send_email" | "send_email" => self.handle_send_email(req.id, &req.params),
            "email.draft_message" | "draft_message" => self.handle_draft_email(req.id, &req.params),
            "email.list_threads" | "list_threads" => self.handle_list_threads(req.id),
            "email.get_thread" | "get_thread" => self.handle_get_thread(req.id, &req.params),

            _ => JsonRpcResponse::error(
                req.id,
                -32601,
                format!("Method not found: {}", method),
                None,
            ),
        }
    }

    fn handle_create_task(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let title = params.get("title").and_then(|v| v.as_str());
        if title.is_none() || title.unwrap().trim().is_empty() {
            return JsonRpcResponse::error(id, -32602, "Invalid params: title required", None);
        }
        let title_str = title.unwrap().to_string();
        let notes = params
            .get("notes")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());
        let due_date = params
            .get("due_date")
            .and_then(|v| v.as_str())
            .map(|s| s.to_string());

        let mut tasks = self.tasks.write();
        let task_id = format!("task_{}", tasks.len() + 1);
        let task = TaskRecord {
            task_id,
            title: title_str,
            status: "needsAction".to_string(),
            notes,
            due_date,
        };
        tasks.push(task.clone());
        JsonRpcResponse::success(id, serde_json::to_value(task).unwrap())
    }

    fn handle_list_tasks(&self, id: Option<Value>) -> JsonRpcResponse {
        let tasks = self.tasks.read();
        let val = serde_json::json!({ "tasks": *tasks });
        JsonRpcResponse::success(id, val)
    }

    fn handle_update_task(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let task_id = params.get("task_id").and_then(|v| v.as_str());
        if task_id.is_none() {
            return JsonRpcResponse::error(id, -32602, "Invalid params: task_id required", None);
        }
        let id_str = task_id.unwrap();
        let mut tasks = self.tasks.write();
        if let Some(task) = tasks.iter_mut().find(|t| t.task_id == id_str) {
            if let Some(status) = params.get("status").and_then(|v| v.as_str()) {
                task.status = status.to_string();
            }
            if let Some(title) = params.get("title").and_then(|v| v.as_str()) {
                task.title = title.to_string();
            }
            JsonRpcResponse::success(id, serde_json::to_value(&*task).unwrap())
        } else {
            JsonRpcResponse::error(id, -32004, format!("Task not found: {}", id_str), None)
        }
    }

    fn handle_browser_open_url(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let url = params.get("url").and_then(|v| v.as_str());
        if url.is_none() || url.unwrap().trim().is_empty() {
            return JsonRpcResponse::error(id, -32602, "Invalid params: url required", None);
        }
        let mut state = self.browser_state.write();
        state.current_url = url.unwrap().to_string();
        state.page_title = format!("Page: {}", state.current_url);
        JsonRpcResponse::success(
            id,
            serde_json::json!({ "status": 200, "opened": true, "url": state.current_url }),
        )
    }

    fn handle_browser_click(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let selector = params.get("selector").and_then(|v| v.as_str());
        if selector.is_none() {
            return JsonRpcResponse::error(id, -32602, "Invalid params: selector required", None);
        }
        let mut state = self.browser_state.write();
        state.elements_clicked.push(selector.unwrap().to_string());
        JsonRpcResponse::success(
            id,
            serde_json::json!({ "status": "clicked", "selector": selector.unwrap() }),
        )
    }

    fn handle_browser_scrape(&self, id: Option<Value>) -> JsonRpcResponse {
        let state = self.browser_state.read();
        JsonRpcResponse::success(
            id,
            serde_json::json!({ "content": state.scraped_content, "url": state.current_url }),
        )
    }

    fn handle_browser_screenshot(&self, id: Option<Value>) -> JsonRpcResponse {
        JsonRpcResponse::success(
            id,
            serde_json::json!({
                "format": "png",
                "data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
            }),
        )
    }

    fn handle_send_email(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let to = params.get("to").and_then(|v| v.as_str());
        let subject = params.get("subject").and_then(|v| v.as_str());
        let body = params.get("body").and_then(|v| v.as_str());

        if to.is_none() || subject.is_none() || body.is_none() {
            return JsonRpcResponse::error(
                id,
                -32602,
                "Invalid params: to, subject, and body required",
                None,
            );
        }

        let new_id = format!("msg_{:03}", self.email_threads.read().len() + 1);
        let thread = EmailThread {
            id: new_id.clone(),
            from: "user@ghostnshell.local".to_string(),
            subject: subject.unwrap().to_string(),
            snippet: body.unwrap().chars().take(40).collect(),
            messages_count: 1,
        };
        self.email_threads.write().push(thread);
        JsonRpcResponse::success(id, serde_json::json!({ "status": "sent", "id": new_id }))
    }

    fn handle_draft_email(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let to = params
            .get("to")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty());
        let subject = params
            .get("subject")
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty());
        if to.is_none() && subject.is_none() {
            return JsonRpcResponse::error(
                id,
                -32602,
                "Invalid params: to or subject required",
                None,
            );
        }
        let to_str = to.unwrap_or("recipient@ghostnshell.local");
        let subject_str = subject.unwrap_or("Untitled Draft");
        let body_str = params.get("body").and_then(|v| v.as_str()).unwrap_or("");
        let draft_id = format!("draft_{:03}", self.email_threads.read().len() + 1);
        let thread = EmailThread {
            id: draft_id.clone(),
            from: format!("draft->{}", to_str),
            subject: subject_str.to_string(),
            snippet: if body_str.is_empty() {
                format!("Draft to {}: {}", to_str, subject_str)
            } else {
                body_str.chars().take(40).collect()
            },
            messages_count: 1,
        };
        self.email_threads.write().push(thread);
        JsonRpcResponse::success(
            id,
            serde_json::json!({
                "status": "drafted",
                "drafted": true,
                "draft_id": draft_id,
                "id": draft_id,
                "to": to_str,
                "subject": subject_str,
            }),
        )
    }

    fn handle_list_threads(&self, id: Option<Value>) -> JsonRpcResponse {
        let threads = self.email_threads.read();
        JsonRpcResponse::success(id, serde_json::json!({ "messages": *threads }))
    }

    fn handle_get_thread(&self, id: Option<Value>, params: &Value) -> JsonRpcResponse {
        let thread_id = params.get("id").and_then(|v| v.as_str());
        if thread_id.is_none() {
            return JsonRpcResponse::error(id, -32602, "Invalid params: id required", None);
        }
        let threads = self.email_threads.read();
        if let Some(th) = threads.iter().find(|t| t.id == thread_id.unwrap()) {
            JsonRpcResponse::success(id, serde_json::to_value(th).unwrap())
        } else {
            JsonRpcResponse::error(
                id,
                -32004,
                format!("Thread not found: {}", thread_id.unwrap()),
                None,
            )
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_mcp_google_tasks_workflow() {
        let bridge = McpClientBridge::new();
        let create_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(1)),
            method: "tasks.create_task".to_string(),
            params: serde_json::json!({ "title": "Implement Milestone M5" }),
        };
        let resp = bridge.handle_request(create_req);
        assert!(resp.error.is_none());
        let res = resp.result.unwrap();
        assert_eq!(res["title"], "Implement Milestone M5");
        assert_eq!(res["status"], "needsAction");

        let list_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(2)),
            method: "tasks.list_tasks".to_string(),
            params: Value::Null,
        };
        let list_resp = bridge.handle_request(list_req);
        let list_res = list_resp.result.unwrap();
        assert_eq!(list_res["tasks"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn test_mcp_browser_and_email_contracts() {
        let bridge = McpClientBridge::new();

        // Browser navigation
        let nav_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(10)),
            method: "browser.navigate".to_string(),
            params: serde_json::json!({ "url": "https://github.com/Set0ri/GhostShell" }),
        };
        let nav_res = bridge.handle_request(nav_req);
        assert_eq!(nav_res.result.unwrap()["status"], 200);

        // Screenshot
        let shot_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(11)),
            method: "browser.screenshot".to_string(),
            params: Value::Null,
        };
        let shot_res = bridge.handle_request(shot_req);
        assert_eq!(shot_res.result.unwrap()["format"], "png");

        // List emails
        let email_req = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(12)),
            method: "email.list_threads".to_string(),
            params: Value::Null,
        };
        let email_res = bridge.handle_request(email_req);
        assert!(
            email_res.result.unwrap()["messages"]
                .as_array()
                .unwrap()
                .len()
                >= 2
        );
    }

    #[test]
    fn test_mcp_error_handling() {
        let bridge = McpClientBridge::new();

        // Unknown method
        let bad_method = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(99)),
            method: "unknown_method".to_string(),
            params: Value::Null,
        };
        let bad_resp = bridge.handle_request(bad_method);
        assert_eq!(bad_resp.error.unwrap().code, -32601);

        // Missing params
        let bad_params = JsonRpcRequest {
            jsonrpc: "2.0".to_string(),
            id: Some(Value::from(100)),
            method: "tasks.create_task".to_string(),
            params: serde_json::json!({}),
        };
        let param_resp = bridge.handle_request(bad_params);
        assert_eq!(param_resp.error.unwrap().code, -32602);

        // Malformed JSON (Parse error)
        let parse_err_resp = bridge.handle_json_str("this is totally not json");
        let parsed: Value = serde_json::from_str(&parse_err_resp).unwrap();
        assert_eq!(parsed["error"]["code"], -32700);
        assert_eq!(parsed["error"]["message"], "Parse error");
    }
}
