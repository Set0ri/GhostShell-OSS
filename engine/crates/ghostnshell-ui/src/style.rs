use serde::{Deserialize, Serialize};

/// Zero-Border & Liquid-Glass Design Invariants.
pub const ZERO_BORDER_CSS: &str = "border: none !important;";
pub const LIQUID_GLASS_BLUR: &str = "backdrop-filter: blur(24px);";
pub const AMBIENT_SHADOW: &str = "box-shadow: 0 16px 32px 0 rgba(0, 0, 0, 0.25);";
pub const TRANSLUCENT_PAPER_BG: &str = "background: rgba(255, 255, 255, 0.08);";

/// Liquid-Glass Card Styling Tokens.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct LiquidGlassSurfaceTokens {
    pub border: String,
    pub backdrop_filter: String,
    pub box_shadow: String,
    pub background: String,
    pub border_radius_px: u32,
}

impl Default for LiquidGlassSurfaceTokens {
    fn default() -> Self {
        Self {
            border: "none !important".to_string(),
            backdrop_filter: "blur(24px)".to_string(),
            box_shadow: "0 16px 32px 0 rgba(0, 0, 0, 0.25)".to_string(),
            background: "rgba(255, 255, 255, 0.08)".to_string(),
            border_radius_px: 16,
        }
    }
}

pub struct UiStyleCompliance;

impl UiStyleCompliance {
    /// Generate compliant CSS stylesheet snippet for a card/tray component.
    pub fn generate_card_css(selector: &str, radius_px: u32) -> String {
        format!(
            "{selector} {{\n  border: none !important;\n  backdrop-filter: blur(24px);\n  background: rgba(255, 255, 255, 0.08);\n  box-shadow: 0 16px 32px 0 rgba(0, 0, 0, 0.25);\n  border-radius: {radius_px}px;\n}}"
        )
    }

    /// Validate that CSS string strictly enforces the Zero-Border Policy
    /// and includes liquid-glass backdrop blur (`blur(24px)` or `blur(48px)`).
    pub fn validate_style_compliance(css: &str) -> bool {
        let has_zero_border =
            css.contains("border: none !important") || css.contains("border:none!important");
        let has_liquid_blur = css.contains("backdrop-filter: blur(24px)")
            || css.contains("backdrop-filter:blur(24px)")
            || css.contains("backdrop-filter: blur(48px)")
            || css.contains("backdrop-filter:blur(48px)");
        has_zero_border && has_liquid_blur
    }
}
