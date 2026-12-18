@echo off
setlocal EnableExtensions EnableDelayedExpansion

:: ============================================================================
:: GhostNShell 2.0 — Windows Desktop Launcher (Hub + Floating Swarm Overlay)
:: ============================================================================

:: Ensure Electron runs as a native GUI app (even if invoked from an IDE shell)
set "ELECTRON_RUN_AS_NODE="
set "GHOSTNSHELL_HEADLESS_TEST="

set "GNS2_ROOT=%~dp0"
if "%GNS2_ROOT:~-1%"=="\" set "GNS2_ROOT=%GNS2_ROOT:~0,-1%"
set "APP_DIR=%GNS2_ROOT%\..\apps\desktop\alternate"
set "BRIDGE_EXE=%GNS2_ROOT%\..\engine\target\release\host_bridge.exe"

echo ========================================================
echo   GhostNShell 2.0 Desktop Host ^& Multi-Shell Overlay
echo ========================================================

:: 1. Verify native Rust SharedGhostEngine binary exists (auto-build if missing)
if not exist "%BRIDGE_EXE%" (
    if exist "%GNS2_ROOT%\..\engine\target\debug\host_bridge.exe" (
        set "BRIDGE_EXE=%GNS2_ROOT%\..\engine\target\debug\host_bridge.exe"
    ) else (
        echo [*] Native host_bridge.exe not found; building release engine...
        set "PATH=%USERPROFILE%\.cargo\bin;%PATH%"
        cargo build --manifest-path "%GNS2_ROOT%\..\engine\Cargo.toml" --release --bin host_bridge
        if errorlevel 1 (
            echo [!] Failed to build host_bridge.exe. Ensure Rust/Cargo is installed.
            pause
            exit /b 1
        )
    )
)

:: 2. Locate installed or npx-cached Electron 31+ runtime for instant 0ms launch
set "ELECTRON_EXE="

if exist "%APP_DIR%\node_modules\electron\dist\electron.exe" (
    set "ELECTRON_EXE=%APP_DIR%\node_modules\electron\dist\electron.exe"
)

if not defined ELECTRON_EXE (
    if exist "%GNS2_ROOT%\..\desktop_electron\node_modules\electron\dist\electron.exe" (
        set "ELECTRON_EXE=%GNS2_ROOT%\..\desktop_electron\node_modules\electron\dist\electron.exe"
    )
)

if not defined ELECTRON_EXE (
    if exist "%LOCALAPPDATA%\npm-cache\_npx" (
        for /f "delims=" %%E in ('dir /b /s "%LOCALAPPDATA%\npm-cache\_npx\electron.exe" 2^>nul') do (
            if not defined ELECTRON_EXE set "ELECTRON_EXE=%%E"
        )
    )
)

:: 3. Launch GhostNShell 2.0 Desktop (Hub + Click-Through Swarm Overlay + Tray)
if defined ELECTRON_EXE (
    echo [*] Starting Electron runtime: "%ELECTRON_EXE%"
    echo [*] App directory:             "%APP_DIR%"
    start "" "%ELECTRON_EXE%" "%APP_DIR%" %*
    exit /b 0
)

echo [*] Cached electron.exe not found; launching via npx electron@31...
pushd "%APP_DIR%"
start "" cmd /c npx.cmd --yes electron@31 . %*
popd
exit /b 0
