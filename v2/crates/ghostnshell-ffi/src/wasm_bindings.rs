use crate::engine::SharedGhostEngine;
#[cfg(target_arch = "wasm32")]
use wasm_bindgen::prelude::*;

#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
pub struct WasmGhostEngine {
    inner: SharedGhostEngine,
}

#[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
impl WasmGhostEngine {
    #[cfg_attr(target_arch = "wasm32", wasm_bindgen(constructor))]
    pub fn new(width: u32, height: u32) -> Self {
        Self {
            inner: SharedGhostEngine::new(width, height),
        }
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn tick(&mut self, dt_seconds: f32) {
        self.inner.tick(dt_seconds);
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn spawn_companion(&mut self, id: u32, x: f32, y: f32) {
        self.inner.spawn_companion(id, x, y);
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn handle_drag(&mut self, id: u32, x: f32, y: f32) {
        self.inner.handle_drag(id, x, y);
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn release_drag(&mut self, id: u32, vx: f32, vy: f32) {
        self.inner.release_drag(id, vx, vy);
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn get_snapshots_ptr(&self) -> *const u8 {
        self.inner.get_snapshot_buffer_ptr()
    }

    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn get_snapshots_len(&self) -> usize {
        self.inner.get_snapshot_buffer_len()
    }

    /// Return raw byte vector copy of snapshots for JS typed arrays.
    #[cfg_attr(target_arch = "wasm32", wasm_bindgen)]
    pub fn get_snapshots_bytes(&self) -> Vec<u8> {
        let ptr = self.inner.get_snapshot_buffer_ptr();
        let len = self.inner.get_snapshot_buffer_len();
        if ptr.is_null() || len == 0 {
            Vec::new()
        } else {
            unsafe { std::slice::from_raw_parts(ptr, len).to_vec() }
        }
    }
}
