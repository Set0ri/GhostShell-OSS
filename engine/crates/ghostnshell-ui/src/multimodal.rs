use serde::{Deserialize, Serialize};

/// Microphone voice command state.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum MicPortState {
    Idle,
    Listening,
    Recording,
    Transcribed { text: String },
    Muted,
}

/// File/photo attachment port descriptor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct AttachmentPort {
    pub file_id: String,
    pub filename: String,
    pub mime_type: String,
    pub byte_size: usize,
    pub data_preview: Option<String>,
}

/// Screen capture / screenshot port descriptor.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ScreenshotPort {
    pub capture_id: u64,
    pub timestamp: f64,
    pub width: u32,
    pub height: u32,
    pub bounds: [f32; 4],
    pub base64_jpeg: Option<String>,
}

/// Audio recording buffer descriptor.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct AudioRecordingPort {
    pub recording_id: u64,
    pub duration_seconds: f32,
    pub sample_rate: u32,
    pub channels: u16,
    pub wav_bytes_count: usize,
}

/// Live screen sharing port descriptor.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ScreensharePort {
    pub stream_id: String,
    pub display_id: u32,
    pub fps: u32,
    pub is_active: bool,
}

/// Multimodal Sensory Port Manager.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MultimodalSensoryHub {
    pub mic_state: MicPortState,
    pub attachments: Vec<AttachmentPort>,
    pub screenshots: Vec<ScreenshotPort>,
    pub recordings: Vec<AudioRecordingPort>,
    pub screenshare: Option<ScreensharePort>,
}

impl Default for MultimodalSensoryHub {
    fn default() -> Self {
        Self::new()
    }
}

impl MultimodalSensoryHub {
    pub fn new() -> Self {
        Self {
            mic_state: MicPortState::Idle,
            attachments: Vec::new(),
            screenshots: Vec::new(),
            recordings: Vec::new(),
            screenshare: None,
        }
    }

    /// Set microphone state.
    pub fn set_mic_state(&mut self, state: MicPortState) {
        self.mic_state = state;
    }

    /// Push an attachment.
    pub fn add_attachment(&mut self, attachment: AttachmentPort) {
        self.attachments.push(attachment);
    }

    /// Record a screenshot.
    pub fn record_screenshot(
        &mut self,
        capture_id: u64,
        timestamp: f64,
        width: u32,
        height: u32,
        bounds: [f32; 4],
        base64_jpeg: Option<String>,
    ) {
        self.screenshots.push(ScreenshotPort {
            capture_id,
            timestamp,
            width,
            height,
            bounds,
            base64_jpeg,
        });
    }

    /// Record audio buffer metadata.
    pub fn record_audio(
        &mut self,
        recording_id: u64,
        duration_seconds: f32,
        sample_rate: u32,
        channels: u16,
        wav_bytes_count: usize,
    ) {
        self.recordings.push(AudioRecordingPort {
            recording_id,
            duration_seconds,
            sample_rate,
            channels,
            wav_bytes_count,
        });
    }

    /// Toggle screenshare status.
    pub fn set_screenshare(&mut self, stream_id: &str, display_id: u32, fps: u32, is_active: bool) {
        self.screenshare = Some(ScreensharePort {
            stream_id: stream_id.to_string(),
            display_id,
            fps,
            is_active,
        });
    }
}
