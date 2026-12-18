fn main() {
    let target_os = std::env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    let target_env = std::env::var("CARGO_CFG_TARGET_ENV").unwrap_or_default();
    if target_os == "windows" && target_env == "msvc" {
        // Delay-load non-hook system DLLs so `host_bridge --hook <HookName>` skips
        // socket, backtrace, RNG, and profile DLL initialization during fast-path execution,
        // while full runtime modes transparently load them on first call.
        for dll in [
            "ws2_32.dll",
            "dbghelp.dll",
            "bcryptprimitives.dll",
            "advapi32.dll",
            "userenv.dll",
        ] {
            println!("cargo:rustc-link-arg-bin=host_bridge=/DELAYLOAD:{dll}");
        }
        println!("cargo:rustc-link-arg-bin=host_bridge=/IGNORE:4199");
        println!("cargo:rustc-link-arg-bin=host_bridge=delayimp.lib");
    }
}
