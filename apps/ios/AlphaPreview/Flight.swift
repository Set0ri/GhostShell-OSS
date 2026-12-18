import AVFoundation
import AVKit
import SwiftUI

@main struct GhostShellFlight: App {
    var body: some Scene {
        WindowGroup { FlightView() }
    }
}

private struct FlightView: View {
    @StateObject private var playback = CompanionPlayback()
    @Environment(\.scenePhase) private var phase
    @State private var dusk = false
    private var startable: Bool { playback.possible || playback.floating }

    var body: some View {
        VStack(spacing: 18) {
            HStack {
                Text("GhostShell").font(.title2.bold())
                Spacer()
                Button { withAnimation { dusk.toggle() } } label: {
                    Image(systemName: dusk ? "sun.max.fill" : "moon.fill")
                        .frame(width: 46, height: 46)
                        .background(.thinMaterial, in: Circle())
                }.accessibilityLabel("Change background")
            }
            Spacer(minLength: 0)
            FilmSurface(playback: playback)
                .aspectRatio(16.0 / 9.0, contentMode: .fit)
                .overlay {
                    if playback.floating { Image(systemName: "pip.fill").font(.largeTitle) }
                    else if !playback.ready && playback.issue == nil { ProgressView() }
                }
                .accessibilityLabel("GhostShell walking and jumping")
            Spacer(minLength: 0)
            if let issue = playback.issue {
                Text(issue).foregroundStyle(.red)
            } else if !playback.supported {
                Text("Picture in Picture is unavailable on this device.")
            } else {
                Text(playback.floating ? "Go Home, then open another app." : "Start Picture in Picture, then go Home.")
                    .font(.headline)
                Text("Wait for the controls to fade. Check whether the wallpaper shows through around the shell.")
                    .font(.subheadline).foregroundStyle(.secondary)
            }
            HStack(spacing: 12) {
                Button {
                    if playback.playing { playback.player.pause() } else { playback.player.play() }
                } label: {
                    Image(systemName: playback.playing ? "pause.fill" : "play.fill")
                        .frame(width: 54, height: 54)
                        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 18))
                }
                .accessibilityLabel(playback.playing ? "Pause" : "Play")
                .disabled(!playback.ready && !playback.floating)
                Button { playback.togglePictureInPicture() } label: {
                    Label(playback.floating ? "Return" : "Picture in Picture",
                          systemImage: playback.floating ? "pip.exit" : "pip.enter")
                        .font(.headline).frame(maxWidth: .infinity, minHeight: 54)
                        .background(Color(red: 0.12, green: 0.22, blue: 0.23), in: RoundedRectangle(cornerRadius: 18))
                        .foregroundStyle(.white)
                }.opacity(startable ? 1 : 0.5).disabled(!startable)
            }
        }
        .multilineTextAlignment(.center)
        .buttonStyle(.plain)
        .padding(24)
        .background {
            LinearGradient(colors: dusk ? [Color(red: 0.1, green: 0.13, blue: 0.26), .indigo] :
                [Color(red: 0.84, green: 0.95, blue: 0.96), .white, Color(red: 0.95, green: 0.93, blue: 1)],
                startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()
        }
        .preferredColorScheme(dusk ? .dark : .light)
        .onAppear {
            playback.open(Bundle.main.url(forResource: "ghostshell-alpha", withExtension: "mov"), resting: false)
        }
        .onChange(of: phase) { value in
            if value == .background && !playback.supported { playback.pauseIfHidden() }
        }
        .onDisappear { playback.close() }
    }
}
