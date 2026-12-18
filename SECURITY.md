# Security Policy

GhostShell takes the security and privacy of desktop and mobile companion runtimes seriously.

## Supported Versions

| Stack / Version | Supported |
|---|---|
| GhostShell 2.0 (`v2/`) | ✅ Supported |
| GhostShell 1.0 (`apps/desktop/`, `app/`) | ✅ Supported |

## Reporting a Vulnerability

If you discover a security vulnerability in GhostShell, **please do not open a public GitHub issue**. Instead:

1. Report it privately via **GitHub Private Vulnerability Reporting** (`Security` -> `Report a vulnerability` on the repository page).
2. Include a clear description of the issue, affected component (`apps/desktop/`, `app/`, `v2/crates/`, `v2/apps/`, or `integrations/mcp/plugins/`), and minimal reproduction steps.
3. We aim to acknowledge receipt within **48 hours** and provide a remediation timeline within **7 days**.

## Core Security Architecture & Invariants

All contributions must preserve the following security boundaries:

1. **Electron Sandbox & Context Isolation**:
   - All `BrowserWindow` instances in `apps/desktop/main.js` and `v2/apps/desktop/main.js` enforce `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
   - Every IPC handler in `main.js` validates `event.senderFrame === event.sender.mainFrame` and verifies the sender's `file://` URL resides within the application's `renderer/` directory.
   - Preload bridges (`preload.js`) enforce strict method/channel allowlists (`ALLOWED_INVOKE_CHANNELS` in 1.0 and `ALLOWED_RPC_METHODS` in 2.0).
2. **Content Security Policy (CSP) & Zero Inline Script Handlers**:
   - All renderer HTML entrypoints enforce `script-src 'self'` with zero `'unsafe-inline'` script directives and zero inline `onerror=` / `onclick=` DOM attributes.
3. **Loopback Binding & Strict CORS**:
   - Local HTTP bridges (`host_bridge` and `v2/apps/shell_ui_rig/server.js`) bind exclusively to `127.0.0.1` by default and restrict CORS headers to loopback origins (`http://127.0.0.1` / `http://localhost`).
4. **Android Broadcast & Overlay Isolation**:
   - Internal broadcast receivers in `AndroidManifest.xml` set `android:exported="false"`.
5. **ReDoS-Immune Pattern Matching (`SafeLinearRegex`)**:
   - User-defined and pack-defined regex triggers execute on a zero-backtracking $O(|P| \cdot |S|)$ Thompson NFA bounded to `<= 512` pattern bytes and `<= 1024` NFA states.
6. **BYO Pack Archive Traversal & Symlink Protection**:
   - `pack_importer.rs` permits only `manifest.json`, `.png`, and `.gif` entries, rejects path traversal (`..`), absolute paths, Windows drive colons (`:`), control bytes, and symlink entries, and enforces strict resource caps: archive `<= 64 MiB`, expanded total `<= 256 MiB`, entries `<= 1,024`, per-image dimensions `<= 4096 x 4096`, and cumulative pack pixels `<= 64,000,000`.
