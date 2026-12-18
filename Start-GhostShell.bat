@echo off
setlocal EnableExtensions

REM ============================================================================
REM GhostShell -- Super-Easy Windows & Android Launcher (Start-GhostShell.bat)
REM Double-click in Explorer or run from PowerShell / Command Prompt with flags:
REM   Start-GhostShell.bat
REM   Start-GhostShell.bat -Mode desktop -Detached -SkipInstall
REM   Start-GhostShell.bat -Mode doctor
REM ============================================================================

set "REPO_ROOT=%~dp0"
set "FORWARD_ARGS=%*"
where powershell >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_ROOT%install-and-run.ps1" %FORWARD_ARGS%
    set "EXIT_CODE=%ERRORLEVEL%"
    goto :finish
)

where pwsh >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    pwsh -NoProfile -ExecutionPolicy Bypass -File "%REPO_ROOT%install-and-run.ps1" %FORWARD_ARGS%
    set "EXIT_CODE=%ERRORLEVEL%"
    goto :finish
)

echo [WARN] PowerShell was not found on PATH. Falling back to Python scripts\dev.py...
where python >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    if "%~1"=="" (
        python "%REPO_ROOT%scripts\dev.py" run --target desktop
    ) else (
        python "%REPO_ROOT%scripts\dev.py" %*
    )
    set "EXIT_CODE=%ERRORLEVEL%"
    goto :finish
)

echo [ERROR] Neither PowerShell nor Python 3.11+ was found on PATH.
echo Please install Node.js 20+ and Python 3.11+ or enable Windows PowerShell.
set "EXIT_CODE=1"

:finish
echo %CMDCMDLINE% | findstr /i /c:"/c" >nul 2>nul
if %ERRORLEVEL% EQU 0 (
    if not "%EXIT_CODE%"=="0" (
        echo.
        pause
    )
)
exit /b %EXIT_CODE%
