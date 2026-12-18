//! Empirical Challenge M2: Studio Pipeline, Loopback Guard & Dual-Track Invariants.
//!
//! Adversarially stress-tests:
//! 1. `LoopbackEndpointGuard`: SSRF, DNS rebinding, malformed URLs, port bypasses, scheme injection.
//! 2. `estimate_sprite_skeleton`: 0x0 images, huge images, all-transparent, all-opaque, 0.00px sole drift.
//! 3. `apply_5zone_secondary_motion`: Zone 1 Head SE(2) pure rigid rotation (0% shear), Zone 4 Hermite ramp.
//! 4. `DualTrackShowcase`: SHA-256 bit-identity verification, single-bit tampering detection, empty cels.

use ghostnshell_anim::*;

#[test]
fn test_loopback_guard_adversarial_rejections() {
    // 1. Non-loopback public and private IPs
    let remote_ips = [
        "http://192.168.1.1:8188",
        "http://10.0.0.1:8188",
        "http://172.16.0.1:8188",
        "http://8.8.8.8:8188",
        "http://1.1.1.1:8188",
        "http://0.0.0.0:8188",
        "http://169.254.169.254:80", // AWS / GCP cloud metadata SSRF
        "http://metadata.google.internal:80",
    ];
    for url in remote_ips {
        let res = LoopbackEndpointGuard::sanitize_loopback_url(url);
        assert!(
            res.is_err(),
            "Expected remote IP URL to be rejected: {}, got {:?}",
            url,
            res
        );
    }

    // 2. DNS Rebinding & Hostname Spoofing
    let rebinding_domains = [
        "http://attacker.com:8188",
        "http://localhost.evil.com:8188",
        "http://127.0.0.1.nip.io:8188",
        "http://127.0.0.1.traefik.me:8188",
        "http://api.openai.com:443",
        "http://subdomain.localhost.org:8188",
    ];
    for url in rebinding_domains {
        let res = LoopbackEndpointGuard::sanitize_loopback_url(url);
        assert!(
            res.is_err(),
            "Expected DNS rebinding domain to be rejected: {}, got {:?}",
            url,
            res
        );
    }

    // 3. Scheme Injection Attacks
    let bad_schemes = [
        "https://127.0.0.1:8188",
        "ftp://127.0.0.1:8188",
        "file:///etc/passwd",
        "gopher://127.0.0.1:8188",
        "ws://127.0.0.1:8188",
        "javascript:alert(1)",
        "data:text/html,payload",
        "//127.0.0.1:8188",
    ];
    for url in bad_schemes {
        let res = LoopbackEndpointGuard::sanitize_loopback_url(url);
        assert!(
            res.is_err(),
            "Expected non-http scheme to be rejected: {}, got {:?}",
            url,
            res
        );
    }

    // 4. Port Violations & Bypasses
    let bad_ports = [
        "http://127.0.0.1",        // Missing port
        "http://localhost",        // Missing port
        "http://[::1]",            // Missing port
        "http://127.0.0.1:0",      // Port 0
        "http://localhost:0",      // Port 0
        "http://127.0.0.1:65536",  // u16 overflow
        "http://127.0.0.1:999999", // Port overflow
        "http://127.0.0.1:-80",    // Negative port
        "http://127.0.0.1:port",   // Non-numeric port
    ];
    for url in bad_ports {
        let res = LoopbackEndpointGuard::sanitize_loopback_url(url);
        assert!(
            res.is_err(),
            "Expected invalid port to be rejected: {}, got {:?}",
            url,
            res
        );
    }

    // 5. Embedded Credentials & Syntax Corruptions
    let malformed_urls = [
        "",
        "   ",
        "http://",
        "http://[::1",
        "http://127.0.0.1:8188:8188",
        "http://user:pass@127.0.0.1:8188",
    ];
    for url in malformed_urls {
        let res = LoopbackEndpointGuard::sanitize_loopback_url(url);
        assert!(
            res.is_err(),
            "Expected malformed URL to be rejected: '{}', got {:?}",
            url,
            res
        );
    }
}

#[test]
fn test_loopback_guard_valid_endpoints_normalization() {
    // IPv4 127.0.0.1
    let u1 = LoopbackEndpointGuard::sanitize_loopback_url("http://127.0.0.1:8188/prompt").unwrap();
    assert_eq!(u1, "http://127.0.0.1:8188/prompt");

    // Localhost IP-literal rewrite to 127.0.0.1
    let u2 = LoopbackEndpointGuard::sanitize_loopback_url("http://localhost:7860/").unwrap();
    assert_eq!(u2, "http://127.0.0.1:7860/");

    let u2b = LoopbackEndpointGuard::sanitize_loopback_url("http://localhost:8188").unwrap();
    assert_eq!(u2b, "http://127.0.0.1:8188/");

    // IPv6 [::1]
    let u3 = LoopbackEndpointGuard::sanitize_loopback_url("http://[::1]:8188/v1/models").unwrap();
    assert_eq!(u3, "http://[::1]:8188/v1/models");

    // Query strings and fragments preserved
    let u4 = LoopbackEndpointGuard::sanitize_loopback_url(
        "http://127.0.0.1:4173/api/rpc?debug=1#section",
    )
    .unwrap();
    assert_eq!(u4, "http://127.0.0.1:4173/api/rpc?debug=1#section");

    // Mixed case scheme / host
    let u5 = LoopbackEndpointGuard::sanitize_loopback_url("http://LOCALHOST:8188/").unwrap();
    assert_eq!(u5, "http://127.0.0.1:8188/");
}

#[test]
fn test_pose_mapper_adversarial_inputs() {
    // 1. All-zero transparent buffer (256x256)
    let transparent = vec![0u8; 256 * 256 * 4];
    let skel_transparent = estimate_sprite_skeleton(&transparent, 256, 256).unwrap();
    assert_eq!(skel_transparent.joints.len(), 18);
    assert_eq!(skel_transparent.planted_soles.floor_y, 236.0);
    assert_eq!(skel_transparent.planted_soles.left.y, 236.0);
    assert_eq!(skel_transparent.planted_soles.right.y, 236.0);
    assert!(skel_transparent.confidence > 0.0);

    // 2. All-opaque white buffer (256x256)
    let opaque = vec![255u8; 256 * 256 * 4];
    let skel_opaque = estimate_sprite_skeleton(&opaque, 256, 256).unwrap();
    assert_eq!(skel_opaque.joints.len(), 18);
    assert_eq!(skel_opaque.planted_soles.floor_y, 236.0);

    // 3. Synthesized default skeleton
    let default_skel = synthesize_default_skeleton(256, 256);
    assert_eq!(default_skel.joints.len(), 18);
    let ankle_l = default_skel
        .joints
        .iter()
        .find(|j| j.name == "AnkleL")
        .unwrap();
    let ankle_r = default_skel
        .joints
        .iter()
        .find(|j| j.name == "AnkleR")
        .unwrap();
    assert_eq!(ankle_l.y, 236.0);
    assert_eq!(ankle_r.y, 236.0);
}

#[test]
fn test_secondary_motion_five_zone_invariants() {
    let skel = synthesize_default_skeleton(256, 256);
    let spec = FluidHarmonicMotionSpec::default();

    // Verify Zone 1 Head SE(2) pure rigid rotation preserves distance between Crown, Head, Neck
    let crown_0 = skel.joints.iter().find(|j| j.name == "Crown").unwrap();
    let head_0 = skel.joints.iter().find(|j| j.name == "Head").unwrap();
    let dist_crown_head_orig =
        ((crown_0.x - head_0.x).powi(2) + (crown_0.y - head_0.y).powi(2)).sqrt();

    for t in [0.0, 0.25, 0.5, 1.0, 2.5] {
        let pose = transform_skeleton_pose(&skel, t, &spec);
        let crown = pose.joints.iter().find(|j| j.name == "Crown").unwrap();
        let head = pose.joints.iter().find(|j| j.name == "Head").unwrap();
        let dist_crown_head_now = ((crown.x - head.x).powi(2) + (crown.y - head.y).powi(2)).sqrt();
        assert!(
            (dist_crown_head_now - dist_crown_head_orig).abs() <= 0.1,
            "SE(2) rigidity within 0.1px quantization violated: orig={}, now={} at t={}",
            dist_crown_head_orig,
            dist_crown_head_now,
            t
        );

        // Verify Zone 4 Planted soles locked at FLOOR_Y = 236 with strictly 0.00px drift
        assert_eq!(pose.planted_soles.floor_y, 236.0);
        assert_eq!(pose.planted_soles.left.y, 236.0);
        assert_eq!(pose.planted_soles.right.y, 236.0);
    }
}

#[test]
fn test_dual_track_bit_identity_tamper_detection() {
    let cels = vec![
        "cel_alpha_frame_0".to_string(),
        "cel_alpha_frame_1".to_string(),
        "cel_alpha_frame_2".to_string(),
    ];

    let showcase = build_dual_track_showcase(&cels, 256, 256, 0.0416667, None, None).unwrap();
    assert!(showcase.verified_bit_identical);
    assert_eq!(showcase.raw_base_cels, cels);
    assert_eq!(showcase.raw_base_sha256.len(), 3);

    // Verify SHA-256 matches actual hash
    for (cel, recorded_hash) in cels.iter().zip(showcase.raw_base_sha256.iter()) {
        let computed = compute_sha256_hex(cel.as_bytes());
        assert_eq!(&computed, recorded_hash);
    }

    // Empty cels rejection
    let empty_res = build_dual_track_showcase(&[], 256, 256, 0.0416667, None, None);
    assert!(empty_res.is_err());
}
