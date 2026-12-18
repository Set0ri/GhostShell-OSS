# Permission handling in the iOS host

This directory provides the SwiftUI stage and a capture adapter. The embedding app owns the Xcode target, Info.plist and capture controls. Add GhostIOSCapture.swift to that target and merge the applicable keys from VoiceUsageDescriptions.plist into its Info.plist.

- Keep stage setup, dragging and companion actions free of permission requests. The stage runs inside the host app.
- From the voice button, call `try await GhostIOSCapture.startVoice(usingAppleSpeech: true) { try beginRecognition() }`. Pass false for microphone-only input and omit the Speech usage key if the app never uses Apple's recognizer. Cancel the task if the initiating view disappears. Handle errors in that view and let users retry.
- For an in-app clip or live video, call `try GhostIOSCapture.startVideo(onFrame:onError:)` from the start action. Handle denial without switching to a different source. Call `GhostIOSCapture.stopVideo(completion:)` on stop or dismissal. This route captures video from the host app only.
- Use the system photo or document picker to attach a selected item. Rendering a snapshot of the app's own view needs no screen recording session.
