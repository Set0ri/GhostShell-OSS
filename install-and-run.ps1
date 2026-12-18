#Requires -Version 5.1
[CmdletBinding()]
param(
    [Parameter(Mandatory = $false)]
    [ValidateSet('', 'desktop', 'v1', 'android', 'android-v2', 'doctor', 'test')]
    [string]$Mode = '',

    [Parameter(Mandatory = $false)]
    [switch]$SkipInstall,

    [Parameter(Mandatory = $false)]
    [switch]$Detached
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RepoRoot

function Write-GhostBanner {
    $emDash = [char]0x2014
    Write-Host ''
    Write-Host '  ========================================================================================' -ForegroundColor Cyan
    Write-Host "   GhostShell $emDash Embodied Desktop & Mobile AI Companions" -ForegroundColor White
    Write-Host '   Supported Today: Windows and Android | macOS available separately | iOS preview' -ForegroundColor DarkCyan
    Write-Host '  ========================================================================================' -ForegroundColor Cyan
    Write-Host ''
}

function Resolve-ToolPath {
    param([Parameter(Mandatory = $true)][string[]]$Candidates)
    foreach ($name in $Candidates) {
        $cmd = Get-Command $name -ErrorAction SilentlyContinue
        if ($null -ne $cmd -and $cmd.Source) {
            return $cmd.Source
        }
    }
    return $null
}

function Ensure-NodeDependencies {
    param(
        [Parameter(Mandatory = $true)][string]$AppDir,
        [Parameter(Mandatory = $true)][string]$Label
    )
    if ($SkipInstall) {
        Write-Host "  [SKIP] Skipping npm dependency check for $Label (-SkipInstall)." -ForegroundColor DarkGray
        return
    }
    $electronDir = Join-Path $AppDir 'node_modules\electron'
    if (Test-Path $electronDir) {
        Write-Host "  [OK] Electron dependencies ready in $Label." -ForegroundColor Green
        return
    }

    $npmCmd = Resolve-ToolPath @('npm.cmd', 'npm')
    if (-not $npmCmd) {
        throw "Node.js / npm is not installed or not on PATH. Install Node.js LTS from https://nodejs.org/ and re-run."
    }

    Write-Host "  [SETUP] Installing $Label dependencies via npm ci..." -ForegroundColor Yellow
    Push-Location $AppDir
    try {
        & $npmCmd ci
        if ($LASTEXITCODE -ne 0) {
            throw "npm ci failed inside $AppDir (exit code $LASTEXITCODE)."
        }
    }
    finally {
        Pop-Location
    }
}

function Start-DesktopApp {
    param(
        [Parameter(Mandatory = $true)][string]$AppDir,
        [Parameter(Mandatory = $true)][string]$NpmScript,
        [Parameter(Mandatory = $true)][string]$Label
    )
    Ensure-NodeDependencies -AppDir $AppDir -Label $Label
    $npmCmd = Resolve-ToolPath @('npm.cmd', 'npm')
    if (-not $npmCmd) {
        throw "npm was not found on PATH."
    }

    Write-Host "  [LAUNCH] Starting $Label..." -ForegroundColor Cyan
    Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    if ($Detached) {
        $electronExe = Join-Path $AppDir 'node_modules\electron\dist\electron.exe'
        if (Test-Path $electronExe) {
            Start-Process -FilePath $electronExe -ArgumentList '.' -WorkingDirectory $AppDir -WindowStyle Hidden
            return
        }
    }
    Push-Location $AppDir
    try {
        if ($NpmScript -eq 'start') {
            & $npmCmd start
        }
        else {
            & $npmCmd run $NpmScript
        }
        if ($LASTEXITCODE -ne 0) {
            exit $LASTEXITCODE
        }
    }
    finally {
        Pop-Location
    }
}

function Invoke-AndroidInstall {
    param(
        [Parameter(Mandatory = $true)][string]$ProjectDir,
        [Parameter(Mandatory = $true)][string]$StackLabel
    )
    Write-Host "  [ANDROID] Preparing $StackLabel build & device install..." -ForegroundColor Cyan

    $adbCmd = Resolve-ToolPath @('adb.exe', 'adb')
    if (-not $adbCmd -and $env:LOCALAPPDATA) {
        $sdkAdb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
        if (Test-Path $sdkAdb) {
            $adbCmd = $sdkAdb
        }
    }

    if ($adbCmd) {
        Write-Host '  [ADB] Checking connected Android phones & emulators (adb devices)...' -ForegroundColor Gray
        $adbOut = & $adbCmd devices
        $adbOut | ForEach-Object { Write-Host "        $_" -ForegroundColor DarkGray }
        $onlineDevices = @($adbOut | Select-Object -Skip 1 | Where-Object { $_ -match '\s+device\s*$' })
        if ($onlineDevices.Count -eq 0) {
            throw "No online Android device or emulator detected via 'adb devices'. Connect a phone with USB Debugging enabled or start an Android Emulator, then re-run."
        }
        Write-Host "  [OK] Detected $($onlineDevices.Count) connected Android target(s)." -ForegroundColor Green
    }
    else {
        Write-Host '  [WARN] adb was not found on PATH; proceeding directly to Gradle :app:installDebug...' -ForegroundColor Yellow
    }

    $gradlew = Join-Path $ProjectDir 'gradlew.bat'
    if (-not (Test-Path $gradlew)) {
        throw "Gradle wrapper not found at $gradlew"
    }

    Write-Host "  [GRADLE] Running .\gradlew.bat :app:installDebug in $StackLabel..." -ForegroundColor Yellow
    Push-Location $ProjectDir
    try {
        & .\gradlew.bat :app:installDebug
        if ($LASTEXITCODE -ne 0) {
            throw "Gradle :app:installDebug failed for $StackLabel (exit code $LASTEXITCODE)."
        }
        Write-Host "  [OK] Successfully installed $StackLabel onto connected Android device!" -ForegroundColor Green
    }
    finally {
        Pop-Location
    }
}

function Invoke-DoctorOrTest {
    param([Parameter(Mandatory = $true)][ValidateSet('doctor', 'test', 'both')][string]$Action)

    $pyCmd = Resolve-ToolPath @('python.exe', 'python', 'py.exe')
    $devScript = Join-Path $RepoRoot 'scripts\dev.py'

    if ($pyCmd -and (Test-Path $devScript)) {
        if ($Action -eq 'doctor' -or $Action -eq 'both') {
            & $pyCmd $devScript doctor
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        if ($Action -eq 'test' -or $Action -eq 'both') {
            & $pyCmd $devScript test --scope all
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        }
        return
    }

    Write-Host '  [DOCTOR] Python 3.11+ not found; running built-in PowerShell toolchain probe...' -ForegroundColor Yellow
    foreach ($tool in @('node', 'npm', 'cargo', 'adb', 'java')) {
        $found = Resolve-ToolPath @("$tool.cmd", "$tool.exe", $tool)
        if ($found) {
            Write-Host ("  [OK]   {0,-10} -> {1}" -f $tool, $found) -ForegroundColor Green
        }
        else {
            Write-Host ("  [MISS] {0,-10} -> not found on PATH" -f $tool) -ForegroundColor DarkYellow
        }
    }
}

function Invoke-GhostMode {
    param([Parameter(Mandatory = $true)][string]$SelectedMode)

    if ($SelectedMode -eq 'v1') { $SelectedMode = 'desktop' }
    if ($SelectedMode -eq 'android-v2') { $SelectedMode = 'android' }
    switch ($SelectedMode) {
        'desktop' {
            Start-DesktopApp -AppDir (Join-Path $RepoRoot 'apps/desktop') -NpmScript 'start' -Label 'GhostShell-OSS Desktop'
        }
        'android' {
            Invoke-AndroidInstall -ProjectDir (Join-Path $RepoRoot 'apps\android') -StackLabel 'GhostShell Android'
        }
        'doctor' {
            Invoke-DoctorOrTest -Action 'doctor'
        }
        'test' {
            Invoke-DoctorOrTest -Action 'test'
        }
        default {
            throw "Unsupported mode: $SelectedMode"
        }
    }
}

Write-GhostBanner

if (-not [string]::IsNullOrWhiteSpace($Mode)) {
    Invoke-GhostMode -SelectedMode $Mode
    exit 0
}

Write-Host '  Choose an action:' -ForegroundColor White
Write-Host '    [1] Launch GhostShell Desktop' -ForegroundColor Green
Write-Host '    [2] Build & Install Android App to Connected Phone/Emulator' -ForegroundColor White
Write-Host '    [3] Run Toolchain Doctor & Test Suite' -ForegroundColor Cyan
Write-Host '    [Q] Quit' -ForegroundColor DarkGray
Write-Host ''

$selection = Read-Host '  Select [1-3 or Q] (Default: 1)'
if ([string]::IsNullOrWhiteSpace($selection)) {
    $selection = '1'
}

switch ($selection.Trim().ToUpperInvariant()) {
    '1' { Invoke-GhostMode -SelectedMode 'desktop' }
    '2' { Invoke-GhostMode -SelectedMode 'android' }
    '3' { Invoke-DoctorOrTest -Action 'both' }
    'Q' { Write-Host '  Goodbye!' -ForegroundColor DarkGray; exit 0 }
    default {
        Write-Host "  [ERROR] Unrecognized menu selection '$selection'." -ForegroundColor Red
        exit 1
    }
}
