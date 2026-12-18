//! Serial, caller-owned HostRuntime session. The renderer never receives this handle.
use crate::host_runtime::{parse, route, rpc_err, rpc_ok, session_reply, HostRuntime};
use ghostnshell_persistence::profile::Profile;
use serde_json::json;
use std::ffi::{c_char, CStr, CString};
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::ptr;

pub struct Session {
    width: u32,
    height: u32,
    world: Option<HostRuntime>,
    profile: Option<Profile>,
}

impl Session {
    pub fn new(width: u32, height: u32) -> Self {
        Self {
            width,
            height,
            world: None,
            profile: None,
        }
    }

    // Profile methods are private to the C and Node adapters. Never expose a disk
    // path on the bridge RPC server, or through generic renderer IPC.
    pub fn call(&mut self, raw: &str) -> Option<String> {
        let request = match parse(raw) {
            Ok(v) => v,
            Err(reply) => return Some(reply),
        };
        route(request, |id, method, params| {
            let result = match method {
                "runtime.profile.open" => {
                    let path = params["path"].as_str().unwrap_or_default();
                    if self.profile.is_some() || path.is_empty() {
                        return rpc_err(id, -32602, "Invalid or already open profile").to_string();
                    }
                    let base = params.get("defaults").cloned().unwrap_or_else(|| json!({}));
                    let initial = params.get("initial").cloned().unwrap_or_else(|| json!({}));
                    Profile::open(path.into(), base, initial, params["desktop"] == true).map(
                        |profile| {
                            let snapshot = profile.snapshot().clone();
                            self.profile = Some(profile);
                            snapshot
                        },
                    )
                }
                "runtime.profile.patch" => {
                    let Some(profile) = self.profile.as_mut() else {
                        return rpc_err(id, -32000, "Profile unavailable").to_string();
                    };
                    profile.patch(params.clone()).cloned()
                }
                _ => {
                    let rt = self.world.get_or_insert_with(|| {
                        HostRuntime::with_data_dir(self.width, self.height, false, None, None)
                    });
                    return session_reply(id, method, params, rt);
                }
            };
            match result {
                Ok(data) => rpc_ok(id, data),
                Err(e) => rpc_err(id, -32000, format!("Profile unavailable: {e}")),
            }
            .to_string()
        })
    }
}

#[no_mangle]
pub extern "C" fn ghostshell_session_create(version: u32, width: u32, height: u32) -> *mut Session {
    if version != 1 || width == 0 || height == 0 {
        return ptr::null_mut();
    }
    Box::into_raw(Box::new(Session::new(width, height)))
}

/// # Safety
/// Pass a live, exclusively owned session and a NUL-terminated UTF-8 request.
/// A non-null return value belongs to the caller until ghostshell_reply_free.
#[no_mangle]
pub unsafe extern "C" fn ghostshell_session_call(
    session: *mut Session,
    request: *const c_char,
) -> *mut c_char {
    if request.is_null() || session.is_null() {
        return ptr::null_mut();
    }
    catch_unwind(AssertUnwindSafe(|| {
        let request = CStr::from_ptr(request).to_str().ok()?;
        let session = &mut *session;
        let reply = session.call(request)?;
        Some(CString::new(reply).ok()?.into_raw())
    }))
    .ok()
    .flatten()
    .unwrap_or(ptr::null_mut())
}

/// # Safety
/// Pass a reply from ghostshell_session_call exactly once, or null.
#[no_mangle]
pub unsafe extern "C" fn ghostshell_reply_free(reply: *mut c_char) {
    if !reply.is_null() {
        drop(CString::from_raw(reply));
    }
}

/// # Safety
/// Pass a session from ghostshell_session_create exactly once, after all calls have finished.
#[no_mangle]
pub unsafe extern "C" fn ghostshell_session_destroy(session: *mut Session) {
    if !session.is_null() {
        drop(Box::from_raw(session));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{json, Value};

    #[test]
    fn session_recoveries_never_repeat_a_tick() {
        let handle = ghostshell_session_create(1, 390, 844);
        assert!(!handle.is_null());
        let call = |method: &str, ticket: Value| {
            let req = CString::new(
                json!({"jsonrpc":"2.0","id":1,"method":method,
                "params":{"stage_receipt":ticket,"view":"stage_v1"}})
                .to_string(),
            )
            .unwrap();
            // SAFETY: Calls are serial and the handle outlives the closure's last use.
            unsafe {
                let reply = ghostshell_session_call(handle, req.as_ptr());
                assert!(!reply.is_null());
                let v: Value = serde_json::from_slice(CStr::from_ptr(reply).to_bytes()).unwrap();
                ghostshell_reply_free(reply);
                v
            }
        };
        let tick = "engine.tick";
        let recover = "bridge.recover_stage_tick";
        assert_eq!(call(tick, json!(-1))["error"]["code"], -32602);
        let frame = call(tick, json!(7));
        assert!(frame["result"]["elapsed_seconds"].as_f64().unwrap() > 0.0);
        assert_eq!(call(tick, json!(7))["error"]["code"], -32009);
        assert_eq!(call(tick, json!(5))["error"]["code"], -32009);
        let saved = call(recover, json!(7));
        assert_eq!(
            serde_json::from_str::<Value>(saved["result"].as_str().unwrap()).unwrap(),
            frame
        );
        call(tick, json!(8));
        assert_eq!(call(recover, json!(7))["error"]["code"], -32004);
        // SAFETY: No more calls can use the handle.
        unsafe { ghostshell_session_destroy(handle) };
    }
}
