//! Deterministic 4x4 Green Calibration Grid & Spatial Prompt Builder (`prompt_builder.rs`).
//!
//! Provides pixel-accurate spatial locking for 2D character sprite synthesis:
//! 1. `[4x4_GREEN_GRID_LOCK]` `#00FF00` / `#00BC00` / `#009800` RGBA spatial calibration grid.
//! 2. 4-view orthographic turnaround & 16-state action prompt generation.
//! 3. `LoopbackEndpointGuard` enforcing zero DNS rebinding, IP-literal loopback rewrites,
//!    and zero-cost local inference security policies.

use serde::{Deserialize, Serialize};

/// Standard floor anchor baseline in 256x256 coordinate space.
pub const CANONICAL_FLOOR_Y: u32 = 236;

/// RGBA color constants for the calibration grid.
pub const COLOR_BG_GREEN: [u8; 4] = [0, 255, 0, 255]; // #00FF00
pub const COLOR_QUARTER_GREEN: [u8; 4] = [0, 188, 0, 255]; // #00BC00
pub const COLOR_CENTER_GREEN: [u8; 4] = [0, 152, 0, 255]; // #009800
pub const COLOR_FLOOR_GREEN: [u8; 4] = [0, 140, 0, 255]; // #008C00

/// Specification string describing the 4x4 calibration grid.
pub const GRID_SPEC_STRING: &str =
    "[4x4_GREEN_GRID_LOCK] cols=4, rows=4, bg=#00FF00, quarter=#00BC00, center=#009800, floor_y=236 (#008C00)";

/// Builds a deterministic prompt conditioned on the 4x4 green grid lock.
pub fn build_studio_prompt(turnaround: bool, action: &str, style: &str) -> String {
    build_studio_prompt_detailed(turnaround, action, style, 0, 24, "")
}

/// Detailed prompt builder supporting frame progression and user base prompt tokens.
pub fn build_studio_prompt_detailed(
    turnaround: bool,
    action: &str,
    style: &str,
    frame_idx: u32,
    total_frames: u32,
    base_prompt: &str,
) -> String {
    let clean_style = if style.trim().is_empty() {
        "cyber_spirit"
    } else {
        style.trim()
    };
    let clean_action = if action.trim().is_empty() {
        "idle"
    } else {
        action.trim()
    };
    let prefix = if base_prompt.trim().is_empty() {
        String::new()
    } else {
        format!("{}, ", base_prompt.trim())
    };

    if turnaround {
        format!(
            "{prefix}2D cel-shaded chibi {clean_style}, 4-view orthographic character turnaround (front view, 3/4 perspective, side profile, back view) crisp clean ink outlines, consistent proportions, studio sprite animation frame [4x4_GREEN_GRID_LOCK] 4x4 pure-green #00FF00 spatial calibration grid: lock head-to-body chibi proportions to the 4x4 grid cells (#00BC00 quarter lines, #009800 50% crosshair), maintain character body mass centered on the x=50% major vertical center line (#009800), pin grounded feet squarely onto the bottom Row-4 FLOOR_Y=236 (#008C00) green reference baseline, and keep the flat #00FF00 screen + green grid lines completely unshaded behind the character."
        )
    } else {
        let frame_tag = if total_frames > 1 {
            format!("frame {}/{}, ", frame_idx + 1, total_frames)
        } else {
            String::new()
        };
        format!(
            "{prefix}2D cel-shaded chibi {clean_style}, {clean_action} choreography, crisp clean ink outlines, consistent proportions, studio sprite animation frame [4x4_GREEN_GRID_LOCK] 4x4 pure-green #00FF00 spatial calibration grid ({frame_tag}action='{clean_action}'): lock head-to-body chibi proportions to the 4x4 grid cells (#00BC00 quarter lines, #009800 50% crosshair), maintain torso spine aligned to the x=50% major vertical center line (#009800) with only controlled locomotion stride offset, pin grounded feet squarely onto the bottom Row-4 FLOOR_Y=236 (#008C00) green reference baseline, and keep the flat #00FF00 screen + green grid lines completely unshaded behind the character."
        )
    }
}

/// Generates a raw RGBA canvas of size `width x height` containing the 4x4 calibration grid.
pub fn render_4x4_green_screen_canvas(width: u32, height: u32) -> Vec<u8> {
    let w = width.max(16) as usize;
    let h = height.max(16) as usize;
    let mut buffer = vec![0u8; w * h * 4];

    // 1. Fill entire canvas with #00FF00
    for chunk in buffer.as_chunks_mut::<4>().0 {
        *chunk = COLOR_BG_GREEN;
    }

    // Grid coordinates
    let qx1 = (w * 25) / 100;
    let qx2 = (w * 50) / 100;
    let qx3 = (w * 75) / 100;

    let qy1 = (h * 25) / 100;
    let qy2 = (h * 50) / 100;
    let qy3 = (h * 75) / 100;

    let floor_y = ((CANONICAL_FLOOR_Y as usize * h) / 256).min(h - 1);

    // Draw vertical lines first
    for y in 0..h {
        // Quarter lines: 25% and 75%
        set_pixel(&mut buffer, w, qx1, y, COLOR_QUARTER_GREEN);
        set_pixel(&mut buffer, w, qx3, y, COLOR_QUARTER_GREEN);

        // Center line: 50% (vertical spine crosshair)
        set_pixel(&mut buffer, w, qx2, y, COLOR_CENTER_GREEN);
    }

    // Draw horizontal lines second
    for x in 0..w {
        // Quarter lines: 25% and 75%
        set_pixel(&mut buffer, w, x, qy1, COLOR_QUARTER_GREEN);
        set_pixel(&mut buffer, w, x, qy3, COLOR_QUARTER_GREEN);

        // Center line: 50% (crosshair)
        set_pixel(&mut buffer, w, x, qy2, COLOR_CENTER_GREEN);

        // Floor baseline
        set_pixel(&mut buffer, w, x, floor_y, COLOR_FLOOR_GREEN);
    }

    // Outer 4px border remains strictly #00FF00 so corner (0,0) is always pure green
    for border in 0..4.min(w.min(h) / 4) {
        for x in 0..w {
            set_pixel(&mut buffer, w, x, border, COLOR_BG_GREEN);
            set_pixel(&mut buffer, w, x, h - 1 - border, COLOR_BG_GREEN);
        }
        for y in 0..h {
            set_pixel(&mut buffer, w, border, y, COLOR_BG_GREEN);
            set_pixel(&mut buffer, w, w - 1 - border, y, COLOR_BG_GREEN);
        }
    }

    buffer
}

/// Composes transparent sprite pixels over the 4x4 green calibration grid.
/// Pixels with alpha > 26 (approx 10% opacity) preserve the foreground sprite;
/// transparent or semi-transparent background pixels show the green calibration grid.
pub fn compose_frame_over_4x4_green_grid(sprite_rgba: &[u8], width: u32, height: u32) -> Vec<u8> {
    let mut canvas = render_4x4_green_screen_canvas(width, height);
    let expected_len = (width as usize) * (height as usize) * 4;
    if sprite_rgba.len() != expected_len {
        return canvas;
    }

    for (fg_chunk, bg_chunk) in sprite_rgba
        .as_chunks::<4>()
        .0
        .iter()
        .zip(canvas.as_chunks_mut::<4>().0.iter_mut())
    {
        let alpha = fg_chunk[3];
        if alpha > 26 {
            *bg_chunk = *fg_chunk;
        }
    }

    canvas
}

#[inline(always)]
fn set_pixel(buffer: &mut [u8], width: usize, x: usize, y: usize, color: [u8; 4]) {
    let offset = (y * width + x) * 4;
    if offset + 4 <= buffer.len() {
        buffer[offset..offset + 4].copy_from_slice(&color);
    }
}

// =========================================================================
// IP-Literal LoopbackEndpointGuard
// =========================================================================

/// Error types when validating local diffusion endpoints.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum LoopbackGuardError {
    EmptyUrl,
    InvalidScheme,
    InvalidHost(String),
    MissingPort,
    ZeroCostViolation(String),
    MalformedUrl(String),
}

impl std::fmt::Display for LoopbackGuardError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::EmptyUrl => write!(f, "Endpoint URL cannot be empty"),
            Self::InvalidScheme => write!(f, "Scheme must be http://"),
            Self::InvalidHost(h) => write!(
                f,
                "Host '{}' violates loopback security. Must be 127.0.0.1 or [::1]",
                h
            ),
            Self::MissingPort => write!(f, "Endpoint URL must specify an explicit port number"),
            Self::ZeroCostViolation(v) => write!(f, "Zero-cost violation: {}", v),
            Self::MalformedUrl(e) => write!(f, "Malformed endpoint URL: {}", e),
        }
    }
}

impl std::error::Error for LoopbackGuardError {}

/// Security guard enforcing strictly loopback IP-literal endpoints
/// (preventing DNS rebinding and cloud leakage).
#[derive(Debug, Clone, Copy, Default)]
pub struct LoopbackEndpointGuard;

impl LoopbackEndpointGuard {
    /// Validates and normalizes an HTTP endpoint string.
    ///
    /// Rules:
    /// 1. Must use `http://` (not https or other schemes).
    /// 2. Host must be `127.0.0.1`, `[::1]`, or `localhost`.
    /// 3. `localhost` is rewritten to literal `127.0.0.1`.
    /// 4. Must specify an explicit port.
    /// 5. Rejects any non-loopback domain or public IP.
    pub fn sanitize_loopback_url(raw: &str) -> Result<String, LoopbackGuardError> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Err(LoopbackGuardError::EmptyUrl);
        }

        // Must start with http://
        if !trimmed.starts_with("http://") {
            return Err(LoopbackGuardError::InvalidScheme);
        }

        let after_scheme = &trimmed["http://".len()..];
        // Split path/query if present
        let authority = after_scheme
            .split(['/', '?', '#'])
            .next()
            .unwrap_or(after_scheme);

        // Split host and port
        let (host, port) = if authority.starts_with('[') {
            // IPv6 literal e.g. [::1]:8188
            let end_bracket = authority.find(']').ok_or_else(|| {
                LoopbackGuardError::MalformedUrl("Missing closing bracket".into())
            })?;
            let host_part = &authority[0..=end_bracket];
            let rest = &authority[end_bracket + 1..];
            if !rest.starts_with(':') {
                return Err(LoopbackGuardError::MissingPort);
            }
            let port_part = &rest[1..];
            (host_part, port_part)
        } else {
            let mut parts = authority.split(':');
            let host_part = parts.next().unwrap_or("");
            let port_part = parts.next().ok_or(LoopbackGuardError::MissingPort)?;
            if parts.next().is_some() {
                return Err(LoopbackGuardError::MalformedUrl("Too many colons".into()));
            }
            (host_part, port_part)
        };

        let parsed_port: u16 = port
            .parse()
            .map_err(|_| LoopbackGuardError::MalformedUrl("Invalid port number".into()))?;
        if parsed_port == 0 {
            return Err(LoopbackGuardError::MissingPort);
        }

        let canonical_host = match host.to_ascii_lowercase().as_str() {
            "127.0.0.1" => "127.0.0.1",
            "localhost" => "127.0.0.1", // IP-literal rewrite
            "[::1]" => "[::1]",
            other => {
                return Err(LoopbackGuardError::InvalidHost(other.to_string()));
            }
        };

        // Construct canonical URL
        let path_part = if let Some(idx) = after_scheme.find('/') {
            &after_scheme[idx..]
        } else {
            "/"
        };

        Ok(format!(
            "http://{}:{}{}",
            canonical_host, parsed_port, path_part
        ))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_green_grid_canvas_dimensions_and_colors() {
        let canvas = render_4x4_green_screen_canvas(256, 256);
        assert_eq!(canvas.len(), 256 * 256 * 4);

        // Corner (0,0) is outer border -> COLOR_BG_GREEN
        assert_eq!(&canvas[0..4], &COLOR_BG_GREEN);

        // Center pixel (128, 128) is center crosshair -> COLOR_CENTER_GREEN
        let center_offset = (128 * 256 + 128) * 4;
        assert_eq!(
            &canvas[center_offset..center_offset + 4],
            &COLOR_CENTER_GREEN
        );

        // Floor pixel (128, 236) is floor baseline -> COLOR_FLOOR_GREEN
        let floor_offset = (236 * 256 + 128) * 4;
        assert_eq!(&canvas[floor_offset..floor_offset + 4], &COLOR_FLOOR_GREEN);
    }

    #[test]
    fn test_prompt_generation_turnaround_and_action() {
        let action_prompt = build_studio_prompt(false, "walk", "cyber_ta");
        assert!(action_prompt.contains("[4x4_GREEN_GRID_LOCK]"));
        assert!(action_prompt.contains("cyber_ta"));
        assert!(action_prompt.contains("walk choreography"));
        assert!(action_prompt.contains("FLOOR_Y=236"));

        let turnaround_prompt = build_studio_prompt(true, "idle", "starlight_witch");
        assert!(turnaround_prompt.contains("[4x4_GREEN_GRID_LOCK]"));
        assert!(turnaround_prompt.contains("4-view orthographic character turnaround"));
        assert!(turnaround_prompt.contains("starlight_witch"));
    }

    #[test]
    fn test_loopback_guard_validation() {
        // Valid local ports
        assert_eq!(
            LoopbackEndpointGuard::sanitize_loopback_url("http://localhost:8188/prompt").unwrap(),
            "http://127.0.0.1:8188/prompt"
        );
        assert_eq!(
            LoopbackEndpointGuard::sanitize_loopback_url("http://127.0.0.1:7860/").unwrap(),
            "http://127.0.0.1:7860/"
        );
        assert_eq!(
            LoopbackEndpointGuard::sanitize_loopback_url("http://[::1]:8188").unwrap(),
            "http://[::1]:8188/"
        );

        // Disallowed domains or remote IPs
        assert!(LoopbackEndpointGuard::sanitize_loopback_url("https://api.openai.com/v1").is_err());
        assert!(LoopbackEndpointGuard::sanitize_loopback_url("http://192.168.1.50:8188").is_err());
        assert!(
            LoopbackEndpointGuard::sanitize_loopback_url("http://evil-rebinding.com:8188").is_err()
        );
        assert!(LoopbackEndpointGuard::sanitize_loopback_url("http://127.0.0.1").is_err());
        // missing port
    }
}
