@echo off
setlocal EnableExtensions EnableDelayedExpansion

:: ============================================================================
:: GhostNShell 2.0 — Shell UI Feel & Motion Rig Launcher (Desktop + Mobile LAN)
:: ============================================================================

set "ELECTRON_RUN_AS_NODE="
set "GNS2_ROOT=%~dp0"
if "%GNS2_ROOT:~-1%"=="\" set "GNS2_ROOT=%GNS2_ROOT:~0,-1%"
set "RIG_DIR=%GNS2_ROOT%\..\apps\desktop\shell_ui_rig"

echo ============================================================
echo   GhostNShell 2.0 — Shell UI Feel ^& Motion Iteration Rig
echo   Desktop App + Browser + Mobile Wi-Fi LAN (Port 4173)
echo ============================================================

if /I "%~1"=="--browser" goto :BROWSER_MODE

:: Locate cached Electron binary for instant native Desktop Rig window
set "ELECTRON_EXE="
if exist "%GNS2_ROOT%\..\apps\desktop\alternate\node_modules\electron\dist\electron.exe" (
    set "ELECTRON_EXE=%GNS2_ROOT%\..\apps\desktop\alternate\node_modules\electron\dist\electron.exe"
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

if defined ELECTRON_EXE (
    echo [*] Launching Desktop Rig Window + LAN Server ^(http://127.0.0.1:4173^)...
    start "" "%ELECTRON_EXE%" "%RIG_DIR%" %*
    exit /b 0
)

:BROWSER_MODE
echo [*] Starting Shell UI Rig Server on http://127.0.0.1:4173 ...
start "GhostNShell UI Rig Server" cmd /k node "%RIG_DIR%\server.js"
timeout /t 1 /nobreak >nul
start "" "http://127.0.0.1:4173"
exit /b 0
