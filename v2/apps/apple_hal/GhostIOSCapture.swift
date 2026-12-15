#if os(iOS)
import Foundation
import AVFoundation
import ReplayKit
import Speech

/// Call from a host control's action. Constructing the overlay needs no permissions.
@MainActor
public enum GhostIOSCapture {
    public enum Failure: LocalizedError {
        case missingDescription(String)
        case microphoneDenied
        case speechDenied
        case screenUnavailable

        public var errorDescription: String? {
            switch self {
            case .missingDescription(let key): return "The host app needs \(key) in Info.plist."
            case .microphoneDenied: return "Allow microphone access in Settings to use voice input."
            case .speechDenied: return "Allow Speech Recognition in Settings to transcribe speech."
            case .screenUnavailable: return "Screen capture is unavailable or already running."
            }
        }
    }

    private static func requireDescription(_ key: String) throws {
        guard let value = Bundle.main.object(forInfoDictionaryKey: key) as? String,
              !value.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
            throw Failure.missingDescription(key)
        }
    }

    /// Request Speech authorization only if this action uses Apple's speech recognizer.
    public static func startVoice(usingAppleSpeech: Bool, start: @MainActor () throws -> Void) async throws {
        try requireDescription("NSMicrophoneUsageDescription")
        if usingAppleSpeech {
            try requireDescription("NSSpeechRecognitionUsageDescription")
            switch SFSpeechRecognizer.authorizationStatus() {
            case .denied, .restricted: throw Failure.speechDenied
            default: break
            }
        }
        try Task.checkCancellation()
        let allowed: Bool = await withCheckedContinuation { continuation in
            if #available(iOS 17.0, *) {
                AVAudioApplication.requestRecordPermission { continuation.resume(returning: $0) }
            } else {
                AVAudioSession.sharedInstance().requestRecordPermission { continuation.resume(returning: $0) }
            }
        }
        guard allowed else { throw Failure.microphoneDenied }
        try Task.checkCancellation()
        if usingAppleSpeech && SFSpeechRecognizer.authorizationStatus() != .authorized {
            let authorized: Bool = await withCheckedContinuation { continuation in
                SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0 == .authorized) }
            }
            guard authorized else { throw Failure.speechDenied }
        }
        try Task.checkCancellation()
        try start()
    }

    /// ReplayKit owns the consent sheet for in-app video. Discard all audio samples.
    public static func startVideo(onFrame: @escaping @Sendable (CMSampleBuffer) -> Void,
                                  onError: @escaping @Sendable (Error) -> Void) throws {
        let recorder = RPScreenRecorder.shared()
        guard recorder.isAvailable, !recorder.isRecording else { throw Failure.screenUnavailable }
        recorder.isMicrophoneEnabled = false
        recorder.isCameraEnabled = false
        recorder.startCapture(handler: { buffer, type, error in
            if let error = error { onError(error) }
            else if type == .video { onFrame(buffer) }
        }, completionHandler: { error in
            if let error = error { onError(error) }
        })
    }

    public static func stopVideo(completion: @escaping (Error?) -> Void) {
        RPScreenRecorder.shared().stopCapture(handler: completion)
    }
}
#endif
