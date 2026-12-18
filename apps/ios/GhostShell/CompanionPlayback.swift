import AVFoundation
import AVKit
import SwiftUI

final class FilmView: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var video: AVPlayerLayer { layer as! AVPlayerLayer }
}

struct FilmSurface: UIViewRepresentable {
    let playback: CompanionPlayback
    func makeUIView(context: Context) -> FilmView {
        let view = FilmView()
        view.isOpaque = false
        view.backgroundColor = .clear
        view.video.isOpaque = false
        view.video.backgroundColor = UIColor.clear.cgColor
        playback.connect(view.video)
        return view
    }
    func updateUIView(_ uiView: FilmView, context: Context) {}
}

@MainActor
final class CompanionPlayback: NSObject, ObservableObject, AVPictureInPictureControllerDelegate {
    let player = AVQueuePlayer()
    let supported = AVPictureInPictureController.isPictureInPictureSupported()
    @Published private(set) var ready = false
    @Published private(set) var possible = false
    @Published private(set) var floating = false
    @Published private(set) var playing = false
    @Published private(set) var issue: String?
    private var looper: AVPlayerLooper?
    private var pip: AVPictureInPictureController?
    private var observations = [NSKeyValueObservation]()
    private var starting = false
    private var restoring = false
    @Published private(set) var restoredToApp = false
    private var ownsSession = false

    func connect(_ layer: AVPlayerLayer) {
        layer.player = player
        layer.videoGravity = .resizeAspect
        observations.append(layer.observe(\.isReadyForDisplay, options: [.initial, .new]) { [weak self] layer, _ in
            Task { @MainActor in self?.ready = layer.isReadyForDisplay }
        })
        observations.append(player.observe(\.rate, options: [.initial, .new]) { [weak self] player, _ in
            Task { @MainActor in self?.playing = player.rate > 0 }
        })
        guard supported, let controller = AVPictureInPictureController(playerLayer: layer) else { return }
        pip = controller
        controller.delegate = self
        // This player is the primary content of the scene sheet. iOS decides
        // whether to continue an active scene when the user leaves the app.
        controller.canStartPictureInPictureAutomaticallyFromInline = true
        observations.append(controller.observe(\.isPictureInPicturePossible, options: [.initial, .new]) { [weak self] controller, _ in
            Task { @MainActor in self?.possible = controller.isPictureInPicturePossible }
        })
    }

    func open(_ url: URL?, resting: Bool) {
        guard looper == nil else { return }
        guard let url else {
            issue = "This scene is unavailable."
            return
        }
        issue = nil
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .moviePlayback, options: .mixWithOthers)
            try session.setActive(true)
            ownsSession = true
        } catch {
            issue = "Picture in Picture is unavailable right now."
        }
        player.isMuted = true
        looper = AVPlayerLooper(player: player, templateItem: AVPlayerItem(url: url))
        if let looper {
            observations.append(looper.observe(\.status, options: [.initial, .new]) { [weak self] looper, _ in
                guard looper.status == .failed else { return }
                Task { @MainActor in self?.issue = "This device couldn’t play the video." }
            })
        }
        if !resting { player.play() }
    }

    // Called only from the explicit Picture in Picture button.
    func togglePictureInPicture() {
        guard let pip else { return }
        if pip.isPictureInPictureActive { pip.stopPictureInPicture(); return }
        guard pip.isPictureInPicturePossible, !starting else { return }
        starting = true
        issue = nil
        pip.startPictureInPicture()
    }

    func pictureInPictureControllerWillStartPictureInPicture(_ controller: AVPictureInPictureController) {
        starting = true
        restoring = false
    }
    func pictureInPictureControllerDidStartPictureInPicture(_ controller: AVPictureInPictureController) {
        starting = false
        floating = true
    }
    func pictureInPictureController(_ controller: AVPictureInPictureController,
                                    failedToStartPictureInPictureWithError error: Error) {
        starting = false
        pauseIfHidden()
        issue = "Couldn’t open the floating window. Try closing any other video first."
    }
    func pictureInPictureController(_ controller: AVPictureInPictureController,
                                    restoreUserInterfaceForPictureInPictureStopWithCompletionHandler completion: @escaping (Bool) -> Void) {
        // Keep the inline destination mounted until AVKit finishes its transition.
        restoring = looper != nil
        completion(restoring)
    }
    func pictureInPictureControllerDidStopPictureInPicture(_ controller: AVPictureInPictureController) {
        floating = false
        pauseIfHidden()
        if restoring {
            restoring = false
            restoredToApp = true
        }
    }
    func pauseIfHidden() {
        if !starting && !floating && UIApplication.shared.applicationState != .active { player.pause() }
    }
    func close() {
        observations.removeAll()
        starting = false
        restoring = false
        ready = false
        possible = false
        floating = false
        playing = false
        pip?.delegate = nil
        pip?.stopPictureInPicture()
        pip = nil
        player.pause()
        looper?.disableLooping()
        looper = nil
        player.removeAllItems()
        if ownsSession {
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
            ownsSession = false
        }
    }
}
