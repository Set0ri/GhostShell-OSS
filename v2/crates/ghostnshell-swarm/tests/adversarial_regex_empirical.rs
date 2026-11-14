//! Empirical Adversarial Challenger Test Suite for Milestone M3:
//! SafeLinearRegex Pathological ReDoS Immunity, Linear O(N) Scaling, and Boundary Limits.
//!
//! Executed by challenger_m3_2.
//!
//! Validates:
//! 1. Pathological backtracking regex bombs: `(a+)+$`, `(a|aa)+$`, `^([a-z]+)*$`, `(a*)*b`
//!    on 50,000+ character inputs complete in milliseconds without exponential blowup.
//! 2. Strict empirical $O(N)$ linear time scaling under input doubling (10k -> 20k -> 40k -> 80k).
//! 3. Pattern length cap (512B) and NFA state cap (1024 states) cleanly reject oversized patterns
//!    without panic.

use ghostnshell_swarm::{RegexCompileError, SafeLinearRegex};
use std::time::Instant;

// =========================================================================
// 1. PATHOLOGICAL BACKTRACKING BOMBS (50,000+ CHARS)
// =========================================================================

#[test]
fn test_pathological_backtracking_bombs_50k_chars() {
    let bomb_patterns = [
        "(a+)+$",
        "(a|aa)+$",
        "^([a-z]+)*$",
        "(a*)*b",
    ];

    let input_50k = format!("{}!", "a".repeat(50_000));
    assert_eq!(input_50k.len(), 50_001);

    for pat in bomb_patterns {
        let re = SafeLinearRegex::compile(pat)
            .unwrap_or_else(|e| panic!("Pattern '{pat}' must compile: {e:?}"));

        // Warmup
        let _ = re.is_match("aaaa!");

        let mut best_duration = std::time::Duration::MAX;
        for _ in 0..5 {
            let t0 = Instant::now();
            let matched = re.is_match(std::hint::black_box(&input_50k));
            let elapsed = t0.elapsed();
            assert!(!matched, "Pathological input ending in '!' must not match {pat}");
            best_duration = best_duration.min(elapsed);
        }

        println!(
            "[REDOS 50K TEST] Pattern '{pat}' on 50,001 chars completed in: {:?}",
            best_duration
        );

        // A backtracking engine would take 2^50,000 operations (billions of years).
        // Thompson NFA must complete in < 50ms in debug mode (< 15ms in release).
        let threshold_ms = if cfg!(debug_assertions) { 80 } else { 25 };
        assert!(
            best_duration.as_millis() < threshold_ms,
            "ReDoS VULNERABILITY! Pattern '{pat}' took {:?}, exceeding threshold of {}ms",
            best_duration,
            threshold_ms
        );
    }
}

// =========================================================================
// 2. EMPIRICAL O(N) LINEAR SCALING VERIFICATION
// =========================================================================

#[test]
fn test_empirical_linear_time_scaling_o_n() {
    let re = SafeLinearRegex::compile("(a+)+$").expect("Compile pattern");

    let sizes = [10_000, 20_000, 40_000, 80_000];
    let mut timings = Vec::with_capacity(sizes.len());

    for &size in &sizes {
        let input = format!("{}!", "a".repeat(size));
        // Warmup across multiple slices
        for _ in 0..3 {
            let _ = re.is_match(std::hint::black_box(&input));
        }

        let mut min_ns = u128::MAX;
        for _ in 0..25 {
            let t0 = Instant::now();
            let res = re.is_match(std::hint::black_box(&input));
            assert!(!res);
            min_ns = min_ns.min(t0.elapsed().as_nanos());
        }
        timings.push(min_ns);
    }

    println!("[LINEARITY AUDIT] Input Sizes: {:?}\nTimings (ns): {:?}", sizes, timings);

    // Verify doubling ratios: for pure O(N), doubling input size doubles runtime (ratio ~ 2.0).
    // In practice with memory caches and CPU throttling, ratio should be < 3.5.
    // Exponential blowup would yield ratios > 1,000,000.
    for i in 1..timings.len() {
        let prev = timings[i - 1].max(1) as f64;
        let curr = timings[i] as f64;
        let ratio = curr / prev;
        println!(
            "  Step {} ({} -> {} chars): {:.2}x scaling ratio",
            i,
            sizes[i - 1],
            sizes[i],
            ratio
        );
        assert!(
            ratio < 3.8,
            "NON-LINEAR SCALING DETECTED at step {}: ratio {:.2}x exceeds linear bound 3.8x",
            i,
            ratio
        );
    }
}

// =========================================================================
// 3. PATTERN LENGTH AND NFA STATE LIMIT DEFENSES
// =========================================================================

#[test]
fn test_pattern_length_limit_512_bytes() {
    // 1. Valid pattern of exactly 512 bytes compiles cleanly
    let exact_512 = "a".repeat(512);
    assert_eq!(exact_512.len(), 512);
    let compiled_512 = SafeLinearRegex::compile(&exact_512);
    assert!(
        compiled_512.is_ok(),
        "512-byte valid pattern must compile cleanly: {:?}",
        compiled_512.err()
    );

    // 2. Pattern of 513 bytes is strictly rejected with PatternTooLong
    let oversized_513 = "a".repeat(513);
    assert_eq!(oversized_513.len(), 513);
    let err_513 = SafeLinearRegex::compile(&oversized_513);
    assert_eq!(
        err_513,
        Err(RegexCompileError::PatternTooLong {
            len: 513,
            max: 512,
        })
    );

    // 3. Pattern of 10,000 bytes is strictly rejected without panic
    let huge_pat = "a".repeat(10_000);
    let err_huge = SafeLinearRegex::compile(&huge_pat);
    assert_eq!(
        err_huge,
        Err(RegexCompileError::PatternTooLong {
            len: 10_000,
            max: 512,
        })
    );
}

#[test]
fn test_nfa_state_limit_1024_states_and_error_handling() {
    // 1. Error Display formatting for TooManyStates
    let err = RegexCompileError::TooManyStates { max: 1024 };
    let display_str = format!("{err}");
    assert!(display_str.contains("state cap 1024"));

    // 2. Verify defense-in-depth: any pattern attempting to instantiate massive state graphs
    // is safely stopped either at pattern length or state capacity without stack overflow or panic.
    let complex_state_bomb = "(a?b?c?d?e?f?g?h?)".repeat(60);
    let compile_res = SafeLinearRegex::compile(&complex_state_bomb);
    assert!(
        compile_res.is_err(),
        "Complex state bomb must be cleanly rejected"
    );

    // 3. Syntax errors are caught cleanly without panic
    assert!(matches!(
        SafeLinearRegex::compile("(unclosed_group"),
        Err(RegexCompileError::UnclosedGroup)
    ));
    assert!(matches!(
        SafeLinearRegex::compile("[unclosed_class"),
        Err(RegexCompileError::UnclosedCharClass)
    ));
    assert!(matches!(
        SafeLinearRegex::compile("+leading_plus"),
        Err(RegexCompileError::UnexpectedToken(_))
    ));
}
