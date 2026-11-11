#![allow(clippy::missing_safety_doc)]

use jni::objects::{JClass, JString};
use jni::sys::{jboolean, jdouble, jfloat, jint, jlong, jobject, jstring, JNI_FALSE, JNI_TRUE};
use jni::JNIEnv;
use parking_lot::Mutex;

use crate::engine::MAX_SNAPSHOT_SLOTS;
use crate::host_runtime::{dispatch_rpc, HostRuntime};

type JniRuntimeHandle = std::sync::Arc<Mutex<HostRuntime>>;

/// JNI native create: constructs thread-safe `HostRuntime` and returns pointer as `jlong`.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeCreate(
    _env: JNIEnv,
    _class: JClass,
    width: jint,
    height: jint,
) -> jlong {
    let runtime: Box<JniRuntimeHandle> = Box::new(std::sync::Arc::new(Mutex::new(
        HostRuntime::new(width as u32, height as u32, false),
    )));
    Box::into_raw(runtime) as jlong
}

/// JNI native create with explicit persistent data directory.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeCreateWithDir(
    mut env: JNIEnv,
    _class: JClass,
    width: jint,
    height: jint,
    data_dir: JString,
) -> jlong {
    let dir_str: String = env
        .get_string(&data_dir)
        .map(|s| s.into())
        .unwrap_or_default();
    let trimmed = dir_str.trim();
    let rt = if trimmed.is_empty() {
        HostRuntime::new(width as u32, height as u32, false)
    } else {
        HostRuntime::with_data_dir(
            width as u32,
            height as u32,
            false,
            Some(std::path::PathBuf::from(trimmed)),
            None,
        )
    };
    let boxed: Box<JniRuntimeHandle> = Box::new(std::sync::Arc::new(Mutex::new(rt)));
    Box::into_raw(boxed) as jlong
}

/// JNI native destroy: persists state and frees the `HostRuntime` instance.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeDestroy(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
) {
    if handle != 0 {
        let boxed = Box::from_raw(handle as *mut JniRuntimeHandle);
        {
            let mut rt = boxed.lock();
            rt.save_runtime_state();
        }
        drop(boxed);
    }
}

/// JNI native tick: steps engine physics & swarm autonomy by `dt` seconds.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeTick(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    dt: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine.tick(dt);
        rt.drain_ring_events_for_leaderboard();
    }
}

/// JNI native direct byte buffer: returns a zero-copy `java.nio.DirectByteBuffer`
/// pointing to the permanently heap-pinned `Box<[CompanionStateSnapshot; 256]>` buffer!
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeGetDirectBuffer(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
) -> jobject {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        let ptr = rt.engine.snapshot_buffer.as_mut_ptr() as *mut u8;
        let len = MAX_SNAPSHOT_SLOTS
            * std::mem::size_of::<ghostnshell_core::snapshot::CompanionStateSnapshot>();
        drop(rt);

        if ptr.is_null() || len == 0 {
            return std::ptr::null_mut();
        }

        match env.new_direct_byte_buffer(ptr, len) {
            Ok(buf) => buf.into_raw(),
            Err(_) => std::ptr::null_mut(),
        }
    } else {
        std::ptr::null_mut()
    }
}

/// JNI native spawn companion: instantiates and registers companion entity.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeSpawnCompanion(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    x: jfloat,
    y: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        let cid = id as u32;
        rt.next_companion_id = rt.next_companion_id.max(cid.saturating_add(1));
        let shell_id = rt
            .companion_shells
            .get(&cid)
            .cloned()
            .unwrap_or_else(|| "aria".to_string());
        rt.engine.spawn_companion_with_shell(cid, &shell_id, x, y);
        rt.companion_shells.insert(cid, shell_id);
    }
}

/// JNI native spawn companion with explicit `shell_id` (normalizing and falling back to `"aria"`).
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeSpawnCompanionWithShell(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    x: jfloat,
    y: jfloat,
    shell_id: JString,
) {
    let raw_shell: String = env
        .get_string(&shell_id)
        .map(|s| s.into())
        .unwrap_or_default();
    let trimmed = raw_shell.trim();
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        let sid = if trimmed.is_empty() {
            "aria".to_string()
        } else {
            rt.canonicalize_shell_id(trimmed)
        };
        let cid = id as u32;
        rt.next_companion_id = rt.next_companion_id.max(cid.saturating_add(1));
        rt.engine.spawn_companion_with_shell(cid, &sid, x, y);
        rt.companion_shells.insert(cid, sid.clone());
        rt.scuffle_board.entry(sid).or_default();
        rt.save_persisted_state();
    }
}

/// JNI native spawn item: drops collectible item in screen bounds.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeSpawnItem(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    item_type: jint,
    x: jfloat,
    y: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        let iid = id as u32;
        rt.next_item_id = rt.next_item_id.max(iid.saturating_add(1));
        rt.engine.spawn_item(iid, item_type as u8, x, y);
    }
}

/// JNI native handle drag: updates companion pointer position during touch/drag.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeHandleDrag(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    x: jfloat,
    y: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine.handle_drag(id as u32, x, y);
    }
}

/// JNI native release drag: flings companion with velocity momentum history.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeReleaseDrag(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    vx: jfloat,
    vy: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine.release_drag(id as u32, vx, vy);
    }
}

/// JNI native set performance mode: dynamically changes hardware pacing budget.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeSetPerformanceMode(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    mode: jint,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.custom_perf.preset_lighting_override = None;
        let (perf_mode, canonical_label) = match mode {
            0 => {
                rt.custom_perf.lighting_enabled = false;
                (
                    ghostnshell_core::performance::PerformanceMode::HighestPerformance,
                    "HighestPerformance",
                )
            }
            1 => {
                rt.custom_perf.lighting_enabled = true;
                (
                    ghostnshell_core::performance::PerformanceMode::Balanced,
                    "Balanced",
                )
            }
            2 => {
                rt.custom_perf.lighting_enabled = true;
                (
                    ghostnshell_core::performance::PerformanceMode::HighestQuality,
                    "HighestQuality",
                )
            }
            3 => (
                ghostnshell_core::performance::PerformanceMode::Custom {
                    target_fps: 60,
                    physics_hz: 120,
                    max_tick_ms: 0.55,
                },
                "Custom",
            ),
            4 => {
                rt.custom_perf.lighting_enabled = false;
                (
                    ghostnshell_core::performance::PerformanceMode::Custom {
                        target_fps: 30,
                        physics_hz: 30,
                        max_tick_ms: 0.35,
                    },
                    "Eco",
                )
            }
            5 => {
                rt.custom_perf.lighting_enabled = true;
                (
                    ghostnshell_core::performance::PerformanceMode::Custom {
                        target_fps: 90,
                        physics_hz: 90,
                        max_tick_ms: 0.70,
                    },
                    "Turbo",
                )
            }
            6 => {
                rt.custom_perf.lighting_enabled = true;
                (
                    ghostnshell_core::performance::PerformanceMode::HighestQuality,
                    "Ultra",
                )
            }
            _ => {
                rt.custom_perf.lighting_enabled = true;
                (
                    ghostnshell_core::performance::PerformanceMode::Balanced,
                    "Balanced",
                )
            }
        };
        rt.engine.set_performance_mode(perf_mode);
        rt.engine.settings_store.update_cascade(|c| {
            c.system.performance_mode = canonical_label.to_string();
        });
        rt.save_persisted_state();
    }
}

/// JNI native wall jump off: impulse releasing wall climbing hold.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeWallJumpOff(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    push_inward_speed: jfloat,
    upward_impulse: jfloat,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine
            .wall_jump_off(id as u32, push_inward_speed, upward_impulse);
    }
}

/// JNI JSON-RPC 2.0 dispatcher: executes any `HostRuntime` RPC method in-process on Android!
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeExecuteRpc(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    rpc_json: JString,
) -> jstring {
    let raw_req: String = match env.get_string(&rpc_json) {
        Ok(s) => s.into(),
        Err(_) => {
            return env
                .new_string("{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32700,\"message\":\"Invalid UTF-8 JNI string\"}}")
                .map(|s| s.into_raw())
                .unwrap_or(std::ptr::null_mut());
        }
    };
    let resp = if let Some(arc_mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        dispatch_rpc(&raw_req, arc_mutex).unwrap_or_else(|| {
            "{\"jsonrpc\":\"2.0\",\"id\":null,\"result\":{\"accepted\":true}}".to_string()
        })
    } else {
        "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32603,\"message\":\"Null engine handle\"}}"
            .to_string()
    };
    match env.new_string(&resp) {
        Ok(s) => s.into_raw(),
        Err(_) => std::ptr::null_mut(),
    }
}

/// JNI native set action: triggers Living Light visual hook & action state on companion `id`.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeSetAction(
    mut env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    action_name: JString,
) -> jboolean {
    let act: String = match env.get_string(&action_name) {
        Ok(s) => s.into(),
        Err(_) => return JNI_FALSE,
    };
    let trimmed = act.trim();
    if trimmed.is_empty() {
        return JNI_FALSE;
    }
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        let cid = id as u32;
        if !rt.engine.companions.iter().any(|c| c.companion_id == cid) {
            return JNI_FALSE;
        }
        rt.engine.apply_action_visual_hook(cid, trimmed);
        let now = HostRuntime::now_secs();
        rt.companion_actions
            .insert(cid, (trimmed.to_string(), now + 4.5));
        JNI_TRUE
    } else {
        JNI_FALSE
    }
}

/// JNI native user grab start: acquires immediate `UserGrab` (`priority = 3`) preemption.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeUserGrabStart(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
    current_time: jdouble,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine.user_grab_start(id as u32, current_time);
    }
}

/// JNI native user grab end: releases `UserGrab` preemption and restores autonomous motion.
#[no_mangle]
pub unsafe extern "C" fn Java_com_ghostnshell_NativeEngine_nativeUserGrabEnd(
    _env: JNIEnv,
    _class: JClass,
    handle: jlong,
    id: jint,
) {
    if let Some(mutex) = (handle as *const JniRuntimeHandle).as_ref() {
        let mut rt = mutex.lock();
        rt.engine.user_grab_end(id as u32);
    }
}
