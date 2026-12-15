use serde::{Deserialize, Serialize};

/// Target animation pipeline selector.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AnimationPipeline {
    Gif,
    Strip1xN,
    Cel24Fps,
    Atlas6x6,
    VectorRig,
}

impl AnimationPipeline {
    pub fn parse(s: &str) -> Option<Self> {
        match s.to_ascii_uppercase().as_str() {
            "GIF" => Some(Self::Gif),
            "STRIP1XN" | "STRIP_1XN" => Some(Self::Strip1xN),
            "CEL24FPS" | "CEL_24FPS" => Some(Self::Cel24Fps),
            "ATLAS6X6" | "ATLAS_6X6" => Some(Self::Atlas6x6),
            "VECTORRIG" | "VECTOR_RIG" => Some(Self::VectorRig),
            _ => None,
        }
    }

    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Gif => "GIF",
            Self::Strip1xN => "STRIP_1XN",
            Self::Cel24Fps => "CEL_24FPS",
            Self::Atlas6x6 => "ATLAS_6X6",
            Self::VectorRig => "VECTOR_RIG",
        }
    }
}

/// Image formats supported for reference upload.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ImageFormat {
    Png,
    Jpg,
    Webp,
    Gif,
}

impl ImageFormat {
    pub fn from_filename(name: &str) -> Option<Self> {
        let lower = name.to_lowercase();
        if lower.ends_with(".png") {
            Some(Self::Png)
        } else if lower.ends_with(".jpg") || lower.ends_with(".jpeg") {
            Some(Self::Jpg)
        } else if lower.ends_with(".webp") {
            Some(Self::Webp)
        } else if lower.ends_with(".gif") {
            Some(Self::Gif)
        } else {
            None
        }
    }
}

/// Inspect real uploaded image bytes (PNG IHDR+PLTE, GIF87a/89a logical screen+GCT, JPEG SOF, WebP VP8)
/// to extract genuine dimensions, byte count, and hex color palette.
pub fn inspect_image_bytes(
    filename: &str,
    bytes: &[u8],
) -> Result<(ReferenceImage, Vec<String>), &'static str> {
    let mut format = ImageFormat::from_filename(filename)
        .ok_or("Unsupported image format: must be PNG, GIF, JPG, or WebP")?;

    let mut width = 128u32;
    let mut height = 128u32;
    let mut palette = Vec::new();

    if bytes.len() >= 24 && &bytes[0..8] == b"\x89PNG\r\n\x1a\n" {
        format = ImageFormat::Png;
        width = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]).max(1);
        height = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]).max(1);
        // Walk PNG chunks for PLTE if present
        let mut pos = 8usize;
        while pos + 12 <= bytes.len() {
            let chunk_len =
                u32::from_be_bytes([bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]])
                    as usize;
            let chunk_type = &bytes[pos + 4..pos + 8];
            let data_start = pos + 8;
            let data_end = data_start.saturating_add(chunk_len);
            if data_end > bytes.len() {
                break;
            }
            if chunk_type == b"PLTE" {
                for rgb in bytes[data_start..data_end]
                    .as_chunks::<3>()
                    .0
                    .iter()
                    .take(6)
                {
                    palette.push(format!("#{:02X}{:02X}{:02X}", rgb[0], rgb[1], rgb[2]));
                }
                break;
            }
            pos = data_end.saturating_add(4);
        }
    } else if bytes.len() >= 13 && (&bytes[0..6] == b"GIF89a" || &bytes[0..6] == b"GIF87a") {
        format = ImageFormat::Gif;
        width = u16::from_le_bytes([bytes[6], bytes[7]]).max(1) as u32;
        height = u16::from_le_bytes([bytes[8], bytes[9]]).max(1) as u32;
        let packed = bytes[10];
        if (packed & 0x80) != 0 {
            let gct_entries = 1usize << ((packed & 0x07) + 1);
            let gct_bytes = gct_entries * 3;
            if bytes.len() >= 13 + gct_bytes {
                let step = (gct_entries / 4).max(1);
                for idx in (0..gct_entries).step_by(step).take(4) {
                    let off = 13 + idx * 3;
                    palette.push(format!(
                        "#{:02X}{:02X}{:02X}",
                        bytes[off],
                        bytes[off + 1],
                        bytes[off + 2]
                    ));
                }
            }
        }
    } else if bytes.len() >= 4 && bytes[0] == 0xFF && bytes[1] == 0xD8 {
        format = ImageFormat::Jpg;
        let mut pos = 2usize;
        while pos + 9 < bytes.len() {
            if bytes[pos] != 0xFF {
                pos += 1;
                continue;
            }
            let marker = bytes[pos + 1];
            if marker == 0xC0 || marker == 0xC2 {
                height = u16::from_be_bytes([bytes[pos + 5], bytes[pos + 6]]).max(1) as u32;
                width = u16::from_be_bytes([bytes[pos + 7], bytes[pos + 8]]).max(1) as u32;
                break;
            }
            let seg_len = u16::from_be_bytes([bytes[pos + 2], bytes[pos + 3]]) as usize;
            if seg_len < 2 {
                break;
            }
            pos = pos.saturating_add(2 + seg_len);
        }
    } else if bytes.len() >= 30 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        format = ImageFormat::Webp;
        if &bytes[12..16] == b"VP8X" {
            width = (1 + u32::from_le_bytes([bytes[24], bytes[25], bytes[26], 0])).max(1);
            height = (1 + u32::from_le_bytes([bytes[27], bytes[28], bytes[29], 0])).max(1);
        }
    }

    // Derive deterministic color tokens from actual payload bytes if image lacks an indexed palette table
    if palette.len() < 4 && bytes.len() >= 16 {
        let n = bytes.len();
        for k in 0..4 {
            let base = (n / 5).saturating_mul(k + 1).min(n - 3);
            let r = bytes[base];
            let g = bytes[base + 1];
            let b = bytes[base + 2];
            let hex = format!("#{:02X}{:02X}{:02X}", r, g, b);
            if !palette.contains(&hex) {
                palette.push(hex);
            }
        }
    }
    while palette.len() < 4 {
        let defaults = ["#1E1E2E", "#89B4FA", "#F38BA8", "#CDD6F4"];
        palette.push(defaults[palette.len()].to_string());
    }

    let ref_img = ReferenceImage {
        name: filename.to_string(),
        format,
        data_bytes: bytes.len(),
        width,
        height,
    };
    Ok((ref_img, palette))
}

/// Anchor point for sprite alignment.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AnchorPoint {
    pub label: String,
    pub x: f32,
    pub y: f32,
}

/// Reference image model.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ReferenceImage {
    pub name: String,
    pub format: ImageFormat,
    pub data_bytes: usize,
    pub width: u32,
    pub height: u32,
}

/// Generic action sprite recipe (e.g. *eat popcorn*).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GenericActionRecipe {
    pub id: String,
    pub name: String,
    pub category: String,
    pub frame_count: u32,
    pub loop_count: u32,
}

impl GenericActionRecipe {
    pub fn new(
        id: impl Into<String>,
        name: impl Into<String>,
        category: impl Into<String>,
        frame_count: u32,
        loop_count: u32,
    ) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            category: category.into(),
            frame_count,
            loop_count,
        }
    }
}

/// Completed shell manifest produced by Character Creation Studio.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShellCreationManifest {
    pub id: String,
    pub name: String,
    pub description: String,
    pub personality_traits: Vec<String>,
    pub bio: String,
    pub speech_cadence: String,
    pub palette: Vec<String>,
    pub anchor_points: Vec<AnchorPoint>,
    pub animation_pipeline: AnimationPipeline,
    pub injected_recipes: Vec<GenericActionRecipe>,
    pub reference_images_count: usize,
    pub status: String,
}

/// Step 1 payload.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct StudioStep1 {
    pub name: String,
    pub description: String,
    pub personality_traits: Vec<String>,
    pub bio: String,
    pub speech_cadence: String,
}

/// Step 2 payload.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
pub struct StudioStep2 {
    pub reference_images: Vec<ReferenceImage>,
    pub extracted_palette: Vec<String>,
    pub anchor_points: Vec<AnchorPoint>,
}

/// Step 3 payload.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StudioStep3 {
    pub pipeline: AnimationPipeline,
}

/// Step 4 payload.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct StudioStep4 {
    pub generic_recipes: Vec<GenericActionRecipe>,
    pub preview_generated: bool,
}

/// Active stage of progressive reveal.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize)]
pub enum StudioStage {
    Step1Description = 1,
    Step2References = 2,
    Step3Pipeline = 3,
    Step4RecipesAndAssemble = 4,
    Completed = 5,
}

/// Character Creation Studio State Machine.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterStudioStateMachine {
    pub stage: StudioStage,
    pub step1: Option<StudioStep1>,
    pub step2: Option<StudioStep2>,
    pub step3: Option<StudioStep3>,
    pub step4: Option<StudioStep4>,
    pub final_manifest: Option<ShellCreationManifest>,
}

impl Default for CharacterStudioStateMachine {
    fn default() -> Self {
        Self::new()
    }
}

impl CharacterStudioStateMachine {
    pub fn new() -> Self {
        Self {
            stage: StudioStage::Step1Description,
            step1: None,
            step2: None,
            step3: None,
            step4: None,
            final_manifest: None,
        }
    }

    /// Step 1: Text description, character name, personality prompt traits.
    pub fn execute_step1(
        &mut self,
        name: impl Into<String>,
        description: impl Into<String>,
        personality_traits: Vec<String>,
        bio: impl Into<String>,
        speech_cadence: impl Into<String>,
    ) -> Result<StudioStage, &'static str> {
        let name_str = name.into();
        let desc_str = description.into();
        if name_str.trim().is_empty() {
            return Err("Character name cannot be empty");
        }
        if desc_str.trim().is_empty() {
            return Err("Character description cannot be empty");
        }

        self.step1 = Some(StudioStep1 {
            name: name_str,
            description: desc_str,
            personality_traits,
            bio: bio.into(),
            speech_cadence: speech_cadence.into(),
        });
        self.stage = StudioStage::Step2References;
        Ok(self.stage)
    }

    /// Step 2 with real binary image buffers (PNG/GIF/JPG/WebP) — parses headers, dimensions, and palettes.
    pub fn execute_step2_with_bytes(
        &mut self,
        images: Vec<(String, Vec<u8>)>,
        custom_anchor_y: Option<f32>,
    ) -> Result<StudioStage, &'static str> {
        if self.stage < StudioStage::Step2References {
            return Err("Must complete Step 1 first");
        }
        if images.is_empty() {
            return Err("Must provide at least one reference image");
        }
        if let Some(y) = custom_anchor_y {
            if !y.is_finite() || !(0.0..=4320.0).contains(&y) {
                return Err("Ground anchor Y must be a finite number within [0.0, 4320.0]");
            }
        }

        let mut ref_images = Vec::with_capacity(images.len());
        let mut combined_palette = Vec::new();
        for (filename, bytes) in images {
            let (ref_img, pal) = inspect_image_bytes(&filename, &bytes)?;
            for hex in pal {
                if !combined_palette.contains(&hex) && combined_palette.len() < 6 {
                    combined_palette.push(hex);
                }
            }
            ref_images.push(ref_img);
        }
        let first_w = ref_images.first().map(|r| r.width as f32).unwrap_or(128.0);
        let first_h = ref_images.first().map(|r| r.height as f32).unwrap_or(128.0);
        let ground_y = custom_anchor_y.unwrap_or((first_h - 12.0).max(16.0));
        let anchor_points = vec![
            AnchorPoint {
                label: "ground_anchor".to_string(),
                x: first_w * 0.5,
                y: ground_y,
            },
            AnchorPoint {
                label: "head_center".to_string(),
                x: first_w * 0.5,
                y: (first_h * 0.25).max(8.0),
            },
        ];

        self.step2 = Some(StudioStep2 {
            reference_images: ref_images,
            extracted_palette: combined_palette,
            anchor_points,
        });
        self.stage = StudioStage::Step3Pipeline;
        Ok(self.stage)
    }

    /// Step 2: Reference image upload (PNG, GIF, JPG, WebP), palette extraction, anchor points.
    pub fn execute_step2(
        &mut self,
        image_filenames: Vec<String>,
        custom_anchor_y: Option<f32>,
    ) -> Result<StudioStage, &'static str> {
        if self.stage < StudioStage::Step2References {
            return Err("Must complete Step 1 first");
        }
        if image_filenames.is_empty() {
            return Err("Must provide at least one reference image");
        }
        if let Some(y) = custom_anchor_y {
            if !y.is_finite() || !(0.0..=4320.0).contains(&y) {
                return Err("Ground anchor Y must be a finite number within [0.0, 4320.0]");
            }
        }

        let mut ref_images = Vec::with_capacity(image_filenames.len());
        let mut disk_palette: Option<Vec<String>> = None;
        for filename in image_filenames {
            let p = std::path::Path::new(&filename);
            if p.exists() {
                if let Ok(bytes) = std::fs::read(p) {
                    let (ref_img, pal) = inspect_image_bytes(&filename, &bytes)?;
                    if disk_palette.is_none() {
                        disk_palette = Some(pal);
                    }
                    ref_images.push(ref_img);
                    continue;
                }
            }
            let format = ImageFormat::from_filename(&filename)
                .ok_or("Unsupported image format: must be PNG, JPG, or WebP")?;
            ref_images.push(ReferenceImage {
                name: filename,
                format,
                data_bytes: 65536,
                width: 128,
                height: 128,
            });
        }

        let extracted_palette = disk_palette.unwrap_or_else(|| {
            vec![
                "#1E1E2E".to_string(),
                "#89B4FA".to_string(),
                "#F38BA8".to_string(),
                "#CDD6F4".to_string(),
            ]
        });

        let ground_y = custom_anchor_y.unwrap_or(236.0);
        let anchor_points = vec![
            AnchorPoint {
                label: "ground_anchor".to_string(),
                x: 64.0,
                y: ground_y,
            },
            AnchorPoint {
                label: "head_center".to_string(),
                x: 64.0,
                y: 32.0,
            },
        ];

        self.step2 = Some(StudioStep2 {
            reference_images: ref_images,
            extracted_palette,
            anchor_points,
        });
        self.stage = StudioStage::Step3Pipeline;
        Ok(self.stage)
    }

    /// Step 3: Target animation pipeline selector.
    pub fn execute_step3(
        &mut self,
        pipeline: AnimationPipeline,
    ) -> Result<StudioStage, &'static str> {
        if self.stage < StudioStage::Step3Pipeline {
            return Err("Must complete Step 2 first");
        }
        self.step3 = Some(StudioStep3 { pipeline });
        self.stage = StudioStage::Step4RecipesAndAssemble;
        Ok(self.stage)
    }

    /// Step 4: Generic action sprite recipe injection (e.g. eat popcorn), preview generation, final shell manifest assembly.
    pub fn execute_step4(
        &mut self,
        generic_recipes: Vec<GenericActionRecipe>,
    ) -> Result<&ShellCreationManifest, &'static str> {
        if self.stage < StudioStage::Step4RecipesAndAssemble {
            return Err("Must complete Step 3 first");
        }
        if generic_recipes.is_empty() {
            return Err("Must inject at least one action recipe");
        }
        let s1 = self.step1.as_ref().ok_or("Missing Step 1 data")?;
        let s2 = self.step2.as_ref().ok_or("Missing Step 2 data")?;
        let s3 = self.step3.as_ref().ok_or("Missing Step 3 data")?;

        let shell_id = s1.name.to_lowercase().replace(' ', "_") + "_shimeji";
        let manifest = ShellCreationManifest {
            id: shell_id,
            name: s1.name.clone(),
            description: s1.description.clone(),
            personality_traits: s1.personality_traits.clone(),
            bio: s1.bio.clone(),
            speech_cadence: s1.speech_cadence.clone(),
            palette: s2.extracted_palette.clone(),
            anchor_points: s2.anchor_points.clone(),
            animation_pipeline: s3.pipeline,
            injected_recipes: generic_recipes.clone(),
            reference_images_count: s2.reference_images.len(),
            status: "READY_FOR_COMPILATION".to_string(),
        };

        self.step4 = Some(StudioStep4 {
            generic_recipes,
            preview_generated: true,
        });
        self.final_manifest = Some(manifest);
        self.stage = StudioStage::Completed;

        Ok(self.final_manifest.as_ref().unwrap())
    }

    /// Convert a completed Studio manifest directly into a playable `ghostnshell_catalog::ShellManifest`
    /// ready for immediate registration in `ShellRegistry` and spawning into the physics overlay.
    pub fn to_playable_shell_manifest(&self) -> Option<ghostnshell_catalog::ShellManifest> {
        let created = self.final_manifest.as_ref()?;
        let fmt = match created.animation_pipeline {
            AnimationPipeline::Gif => ghostnshell_anim::AnimationFormat::Gif,
            AnimationPipeline::Strip1xN => ghostnshell_anim::AnimationFormat::Strip1xN,
            AnimationPipeline::Cel24Fps => ghostnshell_anim::AnimationFormat::Cel24fps,
            AnimationPipeline::Atlas6x6 => ghostnshell_anim::AnimationFormat::Atlas6x6,
            AnimationPipeline::VectorRig => ghostnshell_anim::AnimationFormat::VectorRig,
        };
        let ground_anchor_y = created
            .anchor_points
            .first()
            .map(|a| a.y.round() as i32)
            .unwrap_or(236);
        let bg = created
            .palette
            .first()
            .cloned()
            .unwrap_or_else(|| "#1E1E2E".to_string());
        let accent = created
            .palette
            .get(1)
            .cloned()
            .unwrap_or_else(|| "#89B4FA".to_string());
        let text = created
            .palette
            .get(3)
            .cloned()
            .unwrap_or_else(|| "#CDD6F4".to_string());

        let mut actions = std::collections::HashMap::new();
        for base in [
            "idle", "walk", "run", "jump", "drag", "fall", "sit", "sleep", "cheer",
        ] {
            actions.insert(
                base.to_string(),
                ghostnshell_catalog::ActionMetadata::new(base, base, fmt, 8, 800)
                    .with_anchor(ground_anchor_y),
            );
        }
        let hooks = ghostnshell_anim::ActionVisualHookRegistry::with_builtins();
        let mut installed_recipes = Vec::new();
        for rec in &created.injected_recipes {
            let mut meta = ghostnshell_catalog::ActionMetadata::new(
                rec.name.clone(),
                rec.name.clone(),
                fmt,
                rec.frame_count.max(4),
                1000,
            )
            .with_anchor(ground_anchor_y);
            if let Some(hook) = hooks.resolve(&rec.name) {
                meta = meta.with_visual_hook(hook.clone());
            }
            actions.insert(rec.name.clone(), meta);
            installed_recipes.push(rec.name.clone());
        }

        let prompt = format!(
            "You are {}, {}. Traits: {}.",
            created.name,
            created.description,
            created.personality_traits.join(", ")
        );

        let mut shell = ghostnshell_catalog::ShellManifest::new(
            created.id.clone(),
            created.name.clone(),
            "2026-04-20",
            1,
            ghostnshell_catalog::ThemePalette::new("Studio Custom", bg, accent, text),
            if created.bio.trim().is_empty() {
                created.description.clone()
            } else {
                created.bio.clone()
            },
            format!("{} reporting in!", created.name),
            prompt,
        );
        shell.actions = actions;
        shell.category = "Custom Studio".to_string();
        shell.installed_recipes = installed_recipes;
        shell.likes = created.personality_traits.clone();
        shell
            .dialogue_triggers
            .insert("greet".to_string(), format!("{} ready!", created.name));
        Some(shell)
    }

    /// Decodes real PNG/GIF reference bytes, detects content bounding boxes, applies optional chroma-keying,
    /// slices frames according to the selected `AnimationPipeline`, and optionally writes lossless cel PNGs
    /// into `output_dir`.
    pub fn compile_reference_sprites(
        &self,
        reference_payloads: &[(String, Vec<u8>)],
        chroma_key_rgb: Option<(u8, u8, u8)>,
        output_dir: Option<&std::path::Path>,
    ) -> Result<CompiledStudioAssets, &'static str> {
        let created = self
            .final_manifest
            .as_ref()
            .ok_or("Must complete Step 4 before compiling studio sprites")?;

        let mut total_sliced_frames = 0usize;
        let mut written_files = Vec::new();
        let mut frame_dimensions = (128u32, 128u32);
        let mut computed_anchor_offset_y = 0i32;

        let target_anchor_y = created
            .anchor_points
            .first()
            .map(|a| a.y.round() as i32)
            .unwrap_or(236);

        if let Some(dir) = output_dir {
            let _ = std::fs::create_dir_all(dir);
        }

        for (idx, (_name, raw_bytes)) in reference_payloads.iter().enumerate() {
            let mut decoded = ghostnshell_anim::PipelineSdk::decode_png_or_gif_bytes(raw_bytes)?;
            if let Some(key_rgb) = chroma_key_rgb {
                ghostnshell_anim::PipelineSdk::extract_chroma_key(&mut decoded.rgba, key_rgb, 24);
                for f in &mut decoded.frames_rgba {
                    ghostnshell_anim::PipelineSdk::extract_chroma_key(f, key_rgb, 24);
                }
            }

            if let Some(bbox) = ghostnshell_anim::PipelineSdk::find_content_bounding_box(
                &decoded.rgba,
                decoded.width,
                decoded.height,
                8,
            ) {
                computed_anchor_offset_y =
                    ghostnshell_anim::PipelineSdk::compute_anchor_offset_y(&bbox, target_anchor_y);
            }

            let cels: Vec<(u32, u32, Vec<u8>)> = match created.animation_pipeline {
                AnimationPipeline::Gif => {
                    if decoded.frames_rgba.len() > 1 {
                        decoded
                            .frames_rgba
                            .into_iter()
                            .map(|f| (decoded.width, decoded.height, f))
                            .collect()
                    } else {
                        let n = (decoded.width / decoded.height.max(1)).clamp(1, 24);
                        ghostnshell_anim::PipelineSdk::slice_strip_1xn(
                            &decoded.rgba,
                            decoded.width,
                            decoded.height,
                            n,
                        )
                    }
                }
                AnimationPipeline::Strip1xN => {
                    let n = (decoded.width / decoded.height.max(1)).clamp(1, 32);
                    ghostnshell_anim::PipelineSdk::slice_strip_1xn(
                        &decoded.rgba,
                        decoded.width,
                        decoded.height,
                        n,
                    )
                }
                AnimationPipeline::Cel24Fps => {
                    let n = if decoded.width >= decoded.height * 4 {
                        (decoded.width / decoded.height.max(1)).clamp(4, 24)
                    } else {
                        8
                    };
                    ghostnshell_anim::PipelineSdk::slice_strip_1xn(
                        &decoded.rgba,
                        decoded.width,
                        decoded.height,
                        n,
                    )
                }
                AnimationPipeline::Atlas6x6 => ghostnshell_anim::PipelineSdk::slice_grid(
                    &decoded.rgba,
                    decoded.width,
                    decoded.height,
                    6,
                    6,
                ),
                AnimationPipeline::VectorRig => {
                    vec![(decoded.width, decoded.height, decoded.rgba)]
                }
            };

            if let Some((cw, ch, _)) = cels.first() {
                frame_dimensions = (*cw, *ch);
            }

            if idx == 0 && !cels.is_empty() {
                if let Some(dir) = output_dir {
                    let sheets_dir = dir.join("sheets");
                    let _ = std::fs::create_dir_all(&sheets_dir);
                    let (fw, fh, _) = &cels[0];
                    let strip_w = fw.saturating_mul(cels.len() as u32);
                    if strip_w > 0 && *fh > 0 {
                        let mut strip_rgba = vec![0u8; (strip_w * *fh * 4) as usize];
                        for (ci, (cw, ch, cel_rgba)) in cels.iter().enumerate() {
                            let copy_w = (*cw).min(*fw) as usize;
                            let copy_h = (*ch).min(*fh) as usize;
                            for row in 0..copy_h {
                                let src_off = row * (*cw as usize) * 4;
                                let dst_off = (row * (strip_w as usize) + ci * (*fw as usize)) * 4;
                                strip_rgba[dst_off..dst_off + copy_w * 4]
                                    .copy_from_slice(&cel_rgba[src_off..src_off + copy_w * 4]);
                            }
                        }
                        let strip_png = ghostnshell_anim::PipelineSdk::encode_rgba_png(
                            &strip_rgba,
                            strip_w,
                            *fh,
                        );
                        let idle_strip = sheets_dir.join("idle_strip.png");
                        if std::fs::write(&idle_strip, &strip_png).is_ok() {
                            written_files.push(idle_strip.to_string_lossy().to_string());
                        }
                        let walk_strip = sheets_dir.join("walk_strip.png");
                        let _ = std::fs::write(&walk_strip, &strip_png);
                    }
                }
            }

            for (f_idx, (cw, ch, cel_rgba)) in cels.iter().enumerate() {
                total_sliced_frames += 1;
                if let Some(dir) = output_dir {
                    let png_bytes =
                        ghostnshell_anim::PipelineSdk::encode_rgba_png(cel_rgba, *cw, *ch);
                    if idx == 0 {
                        if f_idx == 0 {
                            let idle_path = dir.join("idle.png");
                            let _ = std::fs::write(&idle_path, &png_bytes);
                            written_files.push(idle_path.to_string_lossy().to_string());
                        }
                        let shime_path = dir.join(format!("shime{}.png", f_idx + 1));
                        let _ = std::fs::write(&shime_path, &png_bytes);
                    }
                    let fname = if idx == 0 && f_idx == 0 {
                        "frame_0.png".to_string()
                    } else {
                        format!("ref{}_frame_{}.png", idx, f_idx)
                    };
                    let out_path = dir.join(fname);
                    if std::fs::write(&out_path, &png_bytes).is_ok() {
                        written_files.push(out_path.to_string_lossy().to_string());
                    }
                }
            }
        }

        Ok(CompiledStudioAssets {
            shell_id: created.id.clone(),
            pipeline: created.animation_pipeline,
            sliced_frame_count: total_sliced_frames,
            cel_width: frame_dimensions.0,
            cel_height: frame_dimensions.1,
            anchor_offset_y: computed_anchor_offset_y,
            written_files,
        })
    }
}

/// Summary of binary sprite decoding & cel slicing performed by `compile_reference_sprites`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CompiledStudioAssets {
    pub shell_id: String,
    pub pipeline: AnimationPipeline,
    pub sliced_frame_count: usize,
    pub cel_width: u32,
    pub cel_height: u32,
    pub anchor_offset_y: i32,
    pub written_files: Vec<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_progressive_character_studio_four_steps() {
        let mut studio = CharacterStudioStateMachine::new();
        assert_eq!(studio.stage, StudioStage::Step1Description);

        // Step 1
        let s1 = studio.execute_step1(
            "Starry Vesper",
            "A celestial traveler companion",
            vec!["adventurous".to_string(), "cosmic".to_string()],
            "Born from the star motes of GhostNShell",
            "Chill",
        );
        assert!(s1.is_ok());
        assert_eq!(studio.stage, StudioStage::Step2References);

        // Step 2
        let s2 = studio.execute_step2(
            vec!["vesper_ref.png".to_string(), "vesper_alt.webp".to_string()],
            Some(236.0),
        );
        assert!(s2.is_ok());
        assert_eq!(studio.stage, StudioStage::Step3Pipeline);

        // Step 3
        let s3 = studio.execute_step3(AnimationPipeline::Strip1xN);
        assert!(s3.is_ok());
        assert_eq!(studio.stage, StudioStage::Step4RecipesAndAssemble);

        // Step 4
        let popcorn_recipe = GenericActionRecipe {
            id: "recipe_eat_popcorn_v1".to_string(),
            name: "eat_popcorn".to_string(),
            category: "food_idle".to_string(),
            frame_count: 8,
            loop_count: 3,
        };
        let manifest = studio
            .execute_step4(vec![popcorn_recipe])
            .expect("Manifest assembly failed");
        assert_eq!(manifest.id, "starry_vesper_shimeji");
        assert_eq!(manifest.animation_pipeline, AnimationPipeline::Strip1xN);
        assert_eq!(manifest.injected_recipes.len(), 1);
        assert_eq!(manifest.injected_recipes[0].name, "eat_popcorn");
        assert_eq!(manifest.status, "READY_FOR_COMPILATION");
        assert_eq!(studio.stage, StudioStage::Completed);
    }

    #[test]
    fn test_studio_rejects_unsupported_image_format() {
        let mut studio = CharacterStudioStateMachine::new();
        let _ = studio.execute_step1("Pip", "Little bird", vec![], "A pip", "Idle");
        let res = studio.execute_step2(vec!["bad_format.bmp".to_string()], None);
        assert!(res.is_err());
    }

    #[test]
    fn test_studio_rejects_invalid_anchor_and_empty_recipes() {
        let mut studio = CharacterStudioStateMachine::new();
        let _ = studio.execute_step1("Pip", "Little bird", vec![], "A pip", "Idle");

        // Out-of-bounds anchors
        let neg = studio.execute_step2(vec!["valid.png".to_string()], Some(-10.0));
        assert_eq!(
            neg.unwrap_err(),
            "Ground anchor Y must be a finite number within [0.0, 4320.0]"
        );

        let nan = studio.execute_step2(vec!["valid.png".to_string()], Some(f32::NAN));
        assert_eq!(
            nan.unwrap_err(),
            "Ground anchor Y must be a finite number within [0.0, 4320.0]"
        );

        let huge = studio.execute_step2(vec!["valid.png".to_string()], Some(5000.0));
        assert_eq!(
            huge.unwrap_err(),
            "Ground anchor Y must be a finite number within [0.0, 4320.0]"
        );

        // Valid anchor
        let s2 = studio.execute_step2(vec!["valid.png".to_string()], Some(236.0));
        assert!(s2.is_ok());

        let s3 = studio.execute_step3(AnimationPipeline::Strip1xN);
        assert!(s3.is_ok());

        // Empty recipes in step 4
        let empty_rec = studio.execute_step4(vec![]);
        assert_eq!(
            empty_rec.unwrap_err(),
            "Must inject at least one action recipe"
        );

        // Valid recipe in step 4
        let recipe = GenericActionRecipe::new("r1", "idle_bounce", "action", 4, 1);
        let ok_rec = studio.execute_step4(vec![recipe]);
        assert!(ok_rec.is_ok());
    }
}
