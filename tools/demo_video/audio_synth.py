"""
Soundtrack & Foley Synthesizer for GhostShell 2.0 Demonstration Videos.

Pure NumPy + SciPy 48kHz stereo DSP audio synthesis.
Generates broadcast-grade electronic ambient music and synchronized UI foley.
Zero hardcoded host machine paths.
"""

from pathlib import Path
import numpy as np
from scipy.io import wavfile


def apply_soft_limiter(stereo_audio: np.ndarray, drive: float = 1.2) -> np.ndarray:
    """
    Applies gentle analog-modeled tanh soft limiting and normalizes peak to -0.5 dBFS.
    """
    driven = np.tanh(stereo_audio * drive)
    max_val = np.max(np.abs(driven))
    if max_val > 1e-6:
        target_peak = 0.944  # -0.5 dBFS
        return driven * (target_peak / max_val)
    return driven


def synth_supersaw(
    t: np.ndarray,
    freq: float,
    detunes: list = [-0.015, -0.007, 0.0, 0.007, 0.015],
) -> np.ndarray:
    """
    Synthesizes rich detuned supersaw waveform.
    """
    sig = np.zeros_like(t, dtype=np.float32)
    for d in detunes:
        f = freq * (1.0 + d)
        phase = (t * f) % 1.0
        saw = 2.0 * phase - 1.0
        sig += saw
    return sig / len(detunes)


def synth_foley_pop(sample_rate: int = 48000, duration: float = 0.08) -> np.ndarray:
    """
    Synthesizes an organic bubble/pop UI click sound.
    """
    t = np.linspace(0.0, duration, int(sample_rate * duration), endpoint=False)
    freq = np.linspace(800.0, 180.0, len(t))
    phase = 2.0 * np.pi * np.cumsum(freq) / sample_rate
    env = np.exp(-t * 60.0)
    sig = np.sin(phase) * env
    return np.column_stack([sig, sig])


def synth_chime_sparkle(sample_rate: int = 48000, duration: float = 0.6) -> np.ndarray:
    """
    Synthesizes a crystalline FM starlight chime.
    """
    t = np.linspace(0.0, duration, int(sample_rate * duration), endpoint=False)
    f_carrier = 1760.0  # A6
    f_mod = 880.0
    mod_index = 2.5 * np.exp(-t * 8.0)
    phase = 2.0 * np.pi * f_carrier * t + mod_index * np.sin(2.0 * np.pi * f_mod * t)
    env = np.exp(-t * 5.0)
    left = np.sin(phase) * env
    right = np.sin(phase + 0.3) * env
    return np.column_stack([left, right])


def synth_video1_soundtrack(
    output_path: str,
    duration_sec: float = 16.0,
    sample_rate: int = 48000,
):
    """
    Video 1: Single-Shell Core Lifecycle Soundtrack.
    Gentle ambient chord progression with soft pulse, foley pops, and sleep chime.
    """
    total_samples = int(sample_rate * duration_sec)
    t = np.linspace(0.0, duration_sec, total_samples, endpoint=False)
    stereo = np.zeros((total_samples, 2), dtype=np.float32)

    # Chord progression: F#m9 -> A -> C#m -> Bsus4 (4s each)
    chords = [
        [185.0, 220.0, 277.18, 329.63],   # F#m9
        [220.0, 277.18, 329.63, 440.0],   # Amaj7
        [138.59, 164.81, 207.65, 277.18], # C#m
        [123.47, 164.81, 185.0, 246.94],  # Bsus4
    ]

    chord_dur = 4.0
    for idx, chord in enumerate(chords):
        c_start = int(idx * chord_dur * sample_rate)
        c_end = min(total_samples, int((idx + 1) * chord_dur * sample_rate))
        c_t = t[c_start:c_end] - (idx * chord_dur)
        c_env = np.sin(np.pi * np.clip(c_t / chord_dur, 0.0, 1.0)) ** 1.5

        chord_sig = np.zeros_like(c_t)
        for f in chord:
            chord_sig += synth_supersaw(c_t, f)
        chord_sig = (chord_sig / len(chord)) * c_env * 0.35

        stereo[c_start:c_end, 0] += chord_sig * 0.95
        stereo[c_start:c_end, 1] += chord_sig * 1.05

    # Sub-bass pulse
    sub_freq = 55.0  # A1
    sub_wave = np.sin(2.0 * np.pi * sub_freq * t) * 0.25
    stereo[:, 0] += sub_wave
    stereo[:, 1] += sub_wave

    # Add foley pops at key UI events:
    # 3.5s (window sit), 7.5s (tray open), 11.5s (chat open), 14.5s (snooze click)
    foley_times = [3.5, 7.5, 11.5, 14.5]
    for ft in foley_times:
        f_idx = int(ft * sample_rate)
        pop = synth_foley_pop(sample_rate)
        p_len = min(len(pop), total_samples - f_idx)
        if p_len > 0:
            stereo[f_idx:f_idx + p_len] += pop[:p_len] * 0.4

    # Master limiter
    mastered = apply_soft_limiter(stereo)
    int16_audio = (mastered * 32767).astype(np.int16)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(output_path, sample_rate, int16_audio)


def synth_video2_soundtrack(
    output_path: str,
    duration_sec: float = 20.0,
    sample_rate: int = 48000,
):
    """
    Video 2: Multi-Shell Swarm & Social Dynamics Soundtrack.
    Upbeat 128 BPM electronic rhythm, boba sip, kiss sparkle chime, and parade fanfare.
    """
    total_samples = int(sample_rate * duration_sec)
    t = np.linspace(0.0, duration_sec, total_samples, endpoint=False)
    stereo = np.zeros((total_samples, 2), dtype=np.float32)

    bpm = 128.0
    beat_dur = 60.0 / bpm

    # 4-on-the-floor kick pulse
    num_beats = int(duration_sec / beat_dur)
    for b in range(num_beats):
        b_time = b * beat_dur
        b_idx = int(b_time * sample_rate)
        k_dur = 0.15
        k_len = int(k_dur * sample_rate)
        if b_idx + k_len < total_samples:
            kt = np.linspace(0.0, k_dur, k_len, endpoint=False)
            k_freq = np.linspace(140.0, 42.0, k_len)
            k_env = np.exp(-kt * 24.0)
            kick = np.sin(2.0 * np.pi * np.cumsum(k_freq) / sample_rate) * k_env * 0.4
            stereo[b_idx:b_idx + k_len, 0] += kick
            stereo[b_idx:b_idx + k_len, 1] += kick

    # Melodic arpeggio synth
    scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25]  # C Major pentatonic
    step_dur = beat_dur / 2.0
    num_steps = int(duration_sec / step_dur)
    for s in range(num_steps):
        s_time = s * step_dur
        s_idx = int(s_time * sample_rate)
        s_len = int(step_dur * sample_rate)
        if s_idx + s_len < total_samples:
            st = np.linspace(0.0, step_dur, s_len, endpoint=False)
            f = scale[s % len(scale)]
            s_env = np.exp(-st * 12.0)
            arp = np.sin(2.0 * np.pi * f * st) * s_env * 0.22
            pan = 0.5 + 0.3 * np.sin(s * 0.4)
            stereo[s_idx:s_idx + s_len, 0] += arp * (1.0 - pan)
            stereo[s_idx:s_idx + s_len, 1] += arp * pan

    # Sparkle kiss chimes at 13.5s and 15.0s
    for ch_time in [13.5, 15.0]:
        c_idx = int(ch_time * sample_rate)
        chime = synth_chime_sparkle(sample_rate)
        c_len = min(len(chime), total_samples - c_idx)
        if c_len > 0:
            stereo[c_idx:c_idx + c_len] += chime[:c_len] * 0.5

    mastered = apply_soft_limiter(stereo)
    int16_audio = (mastered * 32767).astype(np.int16)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(output_path, sample_rate, int16_audio)


def synth_video3_soundtrack(
    output_path: str,
    duration_sec: float = 16.0,
    sample_rate: int = 48000,
):
    """
    Video 3: Side-by-Side Base vs Transformed Animation Soundtrack.
    Analytical cyber electronic pulse, SHA-256 validation ping, harmonic sweeps.
    """
    total_samples = int(sample_rate * duration_sec)
    t = np.linspace(0.0, duration_sec, total_samples, endpoint=False)
    stereo = np.zeros((total_samples, 2), dtype=np.float32)

    # 120Hz sub-bass harmonic drone
    sub = np.sin(2.0 * np.pi * 60.0 * t) * 0.2 + np.sin(2.0 * np.pi * 120.0 * t) * 0.15
    stereo[:, 0] += sub
    stereo[:, 1] += sub

    # High-tech pulse arpeggio
    pulse_freqs = [440.0, 554.37, 659.25, 880.0]
    step = 0.25
    steps = int(duration_sec / step)
    for i in range(steps):
        s_time = i * step
        s_idx = int(s_time * sample_rate)
        s_len = int(step * sample_rate)
        if s_idx + s_len < total_samples:
            st = np.linspace(0.0, step, s_len, endpoint=False)
            f = pulse_freqs[i % len(pulse_freqs)]
            env = np.exp(-st * 16.0)
            tone = (np.sin(2.0 * np.pi * f * st) + 0.3 * np.sin(4.0 * np.pi * f * st)) * env * 0.18
            stereo[s_idx:s_idx + s_len, 0] += tone * 0.8
            stereo[s_idx:s_idx + s_len, 1] += tone * 1.2

    # Verification ping at 1.0s, 7.5s, 14.0s
    for vt in [1.0, 7.5, 14.0]:
        v_idx = int(vt * sample_rate)
        ping = synth_chime_sparkle(sample_rate, duration=0.8)
        p_len = min(len(ping), total_samples - v_idx)
        if p_len > 0:
            stereo[v_idx:v_idx + p_len] += ping[:p_len] * 0.6

    mastered = apply_soft_limiter(stereo)
    int16_audio = (mastered * 32767).astype(np.int16)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    wavfile.write(output_path, sample_rate, int16_audio)
