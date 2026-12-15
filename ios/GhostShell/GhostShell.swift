import SwiftUI
import ImageIO

@main
struct GhostShellApp: App {
    var body: some Scene { WindowGroup { CompanionView() } }
}

private struct Shell: Identifiable {
    let id: String
    let name: String
    var actions: [String] {
        ["idle", "walk", "run", "jump", "cheer", "sit", "sleep"].filter { url($0) != nil }
    }
    func url(_ action: String) -> URL? {
        Bundle.main.url(forResource: action, withExtension: "gif", subdirectory: "characters/" + id)
    }
    static let catalog = [
        Shell(id: "ghostshell", name: "GhostShell"), Shell(id: "ghostshell_ghost", name: "Ghost"),
        Shell(id: "orbi_navy", name: "Orbi Navy"), Shell(id: "orbi_pink", name: "Orbi Pink"),
        Shell(id: "aria", name: "Toko"), Shell(id: "viper", name: "Hina"),
        Shell(id: "kaori", name: "Kaori"), Shell(id: "antigravity", name: "Antigravity"),
        Shell(id: "cyra", name: "Cyra"), Shell(id: "vesper", name: "Vesper"),
        Shell(id: "cyber_ta", name: "Cyber TA"), Shell(id: "ignis", name: "Ignis"),
        Shell(id: "starlight_witch", name: "Starlight Witch")
    ]
}

private struct FrameSequence {
    let frames: [UIImage]
    let ends: [TimeInterval]
    let start = Date()
    init?(url: URL) {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        var frames = [UIImage]()
        var ends = [TimeInterval]()
        for i in 0..<CGImageSourceGetCount(src) {
            guard let image = CGImageSourceCreateImageAtIndex(src, i, nil) else { return nil }
            let properties = CGImageSourceCopyPropertiesAtIndex(src, i, nil) as? [CFString: Any]
            let gif = properties?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
            let delay = (gif?[kCGImagePropertyGIFUnclampedDelayTime] ?? gif?[kCGImagePropertyGIFDelayTime]) as? Double
            frames.append(UIImage(cgImage: image))
            ends.append((ends.last ?? 0) + max(0.01, delay ?? 0.1))
        }
        guard !frames.isEmpty else { return nil }
        self.frames = frames
        self.ends = ends
    }
    func frame(at now: Date) -> UIImage {
        let elapsed = now.timeIntervalSince(start).truncatingRemainder(dividingBy: ends.last ?? 1)
        return frames[ends.firstIndex(where: { $0 > elapsed }) ?? 0]
    }
}

private struct CompanionView: View {
    @Environment(\.scenePhase) private var phase
    @Environment(\.accessibilityReduceMotion) private var reduced
    @AppStorage("shell") private var selection = "ghostshell"
    @AppStorage("rooftop") private var night = false
    @State private var action = "idle"
    @State private var paused = false
    @State private var search = ""
    @State private var sequence: FrameSequence?
    @State private var failed = false
    private var current: Shell { Shell.catalog.first { $0.id == selection } ?? Shell.catalog[0] }
    private var matches: [Shell] {
        Shell.catalog.filter { search.isEmpty || $0.name.localizedCaseInsensitiveContains(search) }
    }
    private var stage: some View {
        ZStack(alignment: .bottom) {
            GeometryReader { area in
                if let file = Bundle.main.url(forResource: night ? "roofs" : "coast", withExtension: "webp", subdirectory: "labs"),
                   let art = UIImage(contentsOfFile: file.path) {
                    Image(uiImage: art).resizable().scaledToFill()
                        .frame(width: area.size.width, height: area.size.height).clipped().accessibilityHidden(true)
                }
            }
            if let sequence {
                TimelineView(.animation(minimumInterval: 1.0 / 30, paused: paused || phase != .active)) { tick in
                    Image(uiImage: sequence.frame(at: tick.date)).resizable().scaledToFit()
                }
                .frame(height: current.id == "ghostshell" ? 88 : 148)
                .padding(.bottom, night ? 12 : 4)
                .accessibilityLabel(current.name + ", " + action)
            } else if failed {
                Text("This animation could not be opened.").padding().background(.regularMaterial)
            } else { ProgressView().padding() }
        }
        .frame(height: 224).background(Color.indigo.opacity(0.15))
        .clipShape(RoundedRectangle(cornerRadius: 24))
        .task(id: current.id + "/" + action) {
            sequence = nil
            failed = false
            guard let url = current.url(action) else { failed = true; return }
            let decoded = await Task.detached(priority: .userInitiated) { FrameSequence(url: url) }.value
            guard !Task.isCancelled else { return }
            sequence = decoded
            failed = decoded == nil
        }
    }
    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    stage
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack {
                            ForEach(current.actions, id: \.self) { clip in
                                Button(clip.capitalized) { action = clip; paused = false }
                                    .buttonStyle(.borderedProminent)
                                    .tint(action == clip ? Color.indigo : Color.secondary)
                            }
                        }
                    }
                    Text("ShellDex").font(.title2.bold())
                    TextField("Find a companion", text: $search).textFieldStyle(.roundedBorder)
                    if matches.isEmpty { Text("No companions match your search.").foregroundStyle(.secondary) }
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 136))], spacing: 12) {
                        ForEach(matches) { shell in
                            Button {
                                selection = shell.id
                                action = "idle"
                                paused = reduced
                            } label: {
                                VStack {
                                    if let file = shell.url("idle"), let image = UIImage(contentsOfFile: file.path) {
                                        Image(uiImage: image).resizable().scaledToFit().frame(height: 76)
                                    }
                                    Text(shell.name).font(.subheadline.weight(.semibold))
                                }
                                .frame(maxWidth: .infinity).padding(10)
                                .background(Color.indigo.opacity(current.id == shell.id ? 0.22 : 0.07),
                                            in: RoundedRectangle(cornerRadius: 16))
                            }.buttonStyle(.plain).accessibilityAddTraits(current.id == shell.id ? .isSelected : [])
                        }
                    }
                }.padding()
            }
            .navigationTitle(current.name)
            .toolbar {
                Button { night.toggle() } label: {
                    Label("Change scene", systemImage: night ? "sun.max" : "moon.stars")
                }
                Button { paused.toggle() } label: {
                    Label(paused ? "Play" : "Pause", systemImage: paused ? "play.fill" : "pause.fill")
                }
            }
            .onAppear { paused = reduced }
            .onChange(of: reduced) { paused = $0 }
        }
    }
}
