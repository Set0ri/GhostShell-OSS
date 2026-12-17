import AVFoundation
import AVKit
import SwiftUI

private final class FilmView: UIView {
    override class var layerClass: AnyClass { AVPlayerLayer.self }
    var video: AVPlayerLayer { layer as! AVPlayerLayer }
}

private struct FilmSurface: UIViewRepresentable {
    let playback: CompanionPlayback
    func makeUIView(context: Context) -> FilmView {
        let view = FilmView()
        playback.connect(view.video)
        return view
    }
    func updateUIView(_ uiView: FilmView, context: Context) {}
}

@MainActor
private final class CompanionPlayback: NSObject, ObservableObject, AVPictureInPictureControllerDelegate {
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

    func open(_ shell: Shell, resting: Bool) {
        guard looper == nil else { return }
        guard let url = Bundle.main.url(forResource: shell.id, withExtension: "mp4", subdirectory: "Scenes") else {
            issue = "This scene is unavailable."
            return
        }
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

struct CompanionPlayer: View {
    let shell: Shell
    @EnvironmentObject private var stage: Stage
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @StateObject private var playback = CompanionPlayback()

    var body: some View {
        VStack(spacing: 16) {
            HStack {
                Text(shell.name).font(.system(.title2, design: .rounded, weight: .bold))
                Spacer()
                Button { dismiss() } label: {
                    Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44)
                        .background(.quaternary, in: Circle())
                }.accessibilityLabel("Close scene").accessibilityIdentifier("scene.close")
            }
            FilmSurface(playback: playback)
                .aspectRatio(512.0 / 416.0, contentMode: .fit)
                .background(.black)
                .overlay {
                    if playback.floating {
                        Image(systemName: "pip.fill").font(.largeTitle).foregroundStyle(.white)
                    } else if !playback.ready && playback.issue == nil {
                        ProgressView().tint(.white)
                    }
                }
                .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
                .contentShape(Rectangle())
                .onTapGesture { stage.talk(to: shell) }
                .accessibilityElement(children: .ignore)
                .accessibilityAddTraits(.isButton)
                .accessibilityAction { stage.talk(to: shell) }
                .accessibilityIdentifier(playback.floating ? "scene.floating" : (playback.ready ? "scene.ready" : "scene.loading"))
                .accessibilityLabel(Text("Chat with " + shell.name))
            HStack(spacing: 10) {
                Button {
                    if playback.playing { playback.player.pause() } else { playback.player.play() }
                } label: {
                    Glyph(playback.playing ? "MotionPause" : "MotionPlay")
                        .frame(width: 52, height: 50).background(.quaternary, in: RoundedRectangle(cornerRadius: 16))
                }
                .disabled(!playback.ready && !playback.floating)
                .accessibilityLabel(playback.playing ? "Pause" : "Play")
                .accessibilityIdentifier(playback.playing ? "scene.pause" : "scene.play")
                if playback.supported {
                    Button { playback.togglePictureInPicture() } label: {
                        Label(playback.floating ? "Return to app" : "Picture in Picture",
                              systemImage: playback.floating ? "pip.exit" : "pip.enter")
                            .font(.headline).foregroundStyle(.white)
                            .frame(maxWidth: .infinity, minHeight: 50)
                            .background(Color.cobalt, in: RoundedRectangle(cornerRadius: 16))
                    }
                    .disabled(!playback.floating && !playback.possible)
                    .opacity(playback.possible || playback.floating ? 1 : 0.5)
                    .accessibilityIdentifier(playback.floating ? "scene.return" : "scene.start")
                }
            }
            Text(playback.issue ?? (playback.supported
                ? "Go Home or switch apps to float this scene. If it stays here, tap Picture in Picture. Tap the scene here or restore the floating video to chat."
                : "Picture in Picture isn’t supported on this device. You can watch the scene here."))
                .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: 390).padding(22)
        .presentationDetents([.height(550), .large])
        .presentationDragIndicator(.visible)
        .onAppear { playback.open(shell, resting: stage.actions[shell.id] == "sleep") }
        .onChange(of: phase) { phase in
            // Do not pause during the handoff to automatic Picture in Picture.
            if phase == .background && !playback.supported { playback.pauseIfHidden() }
        }
        .onChange(of: playback.restoredToApp) { restored in
            if restored && stage.sceneShell == shell { stage.talk(to: shell) }
        }
        .onReceive(NotificationCenter.default.publisher(for: .shellRestRequested)) { note in
            guard let resting = note.object as? Bool else { return }
            if resting { playback.player.pause() } else { playback.player.play() }
        }
        .onReceive(NotificationCenter.default.publisher(for: .shellRecallRequested)) { _ in playback.close() }
        .onDisappear { playback.close() }
    }
}
