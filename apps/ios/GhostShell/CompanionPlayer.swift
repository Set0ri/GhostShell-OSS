import AVFoundation
import AVKit
import SwiftUI

struct CompanionPlayer: View {
    let shell: Shell
    @EnvironmentObject private var stage: Stage
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @StateObject private var playback = CompanionPlayback()
    @State private var clearScene = false

    private var alphaMovie: URL? {
        guard shell.id == "ghostshell" else { return nil }
        return Bundle.main.url(forResource: "ghostshell-alpha", withExtension: "mov")
    }

    private func loadVideo() {
        let scene = Bundle.main.url(forResource: shell.id, withExtension: "mp4", subdirectory: "Scenes")
        playback.open(clearScene ? alphaMovie : scene, resting: stage.actions[shell.id] == "sleep")
    }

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
                .id(clearScene)
                .aspectRatio(clearScene ? 16.0 / 9.0 : 512.0 / 416.0, contentMode: .fit)
                .background(clearScene ? Color.clear : Color.black)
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
            if alphaMovie != nil {
                Button {
                    playback.close()
                    clearScene.toggle()
                    loadVideo()
                } label: {
                    Label(clearScene ? "Use artwork" : "Try transparent video",
                          systemImage: clearScene ? "photo" : "square.on.circle")
                        .frame(minHeight: 44)
                }
                .disabled(playback.floating)
                .accessibilityIdentifier("scene.background")
            }
            Text(playback.issue ?? (playback.supported
                ? (clearScene ? "Try Picture in Picture over Home or another app. iOS may still show a window."
                              : "Go Home or switch apps to float the scene. Restore the video to chat.")
                : "Picture in Picture isn’t supported on this device. You can watch the scene here."))
                .font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: 390).padding(22)
        .presentationDetents([.height(550), .large])
        .presentationDragIndicator(.visible)
        .onAppear { loadVideo() }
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
