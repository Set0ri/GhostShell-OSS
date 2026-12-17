//! Serial, caller-owned HostRuntime session. The renderer never receives this handle.
use crate::host_runtime::{dispatch_serial, HostRuntime};
use std::ffi::{c_char, CStr, CString};
use std::panic::{catch_unwind, AssertUnwindSafe};
use std::ptr;

pub struct Session {
    width: u32,
    height: u32,
    world: Option<HostRuntime>,
}

#[no_mangle]
pub extern "C" fn ghostshell_session_create(version: u32, width: u32, height: u32) -> *mut Session {
    if version != 1 || width == 0 || height == 0 {
        return ptr::null_mut();
    }
    Box::into_raw(Box::new(Session {
        width,
        height,
        world: None,
    }))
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
        let reply = dispatch_serial(request, || {
            session.world.get_or_insert_with(|| {
                HostRuntime::with_data_dir(session.width, session.height, false, None, None)
            })
        })?;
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
