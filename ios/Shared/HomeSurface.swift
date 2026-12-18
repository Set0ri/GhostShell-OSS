import AppIntents
import SwiftUI
import WidgetKit

extension HomeCompanion {
    var chat: URL { URL(string: "ghostshell://chat/" + id)! }

    mutating func apply(_ action: String) {
        switch action {
        case "tools": tools.toggle()
        case "rest": sleeping.toggle()
        case "play": play()
        default: break
        }
    }
}

@available(iOS 17, *)
struct HomeAction: AppIntent {
    static let title: LocalizedStringResource = "Interact with Home Screen shell"
    static var isDiscoverable: Bool { false }
    @Parameter(title: "Action") var action: String

    @Parameter(title: "Position") var position: String

    init() {}
    init(_ action: String, _ position: HomePosition) {
        self.action = action
        self.position = position.id
    }

    func perform() async throws -> some IntentResult {
        let store = HomeStore(position: HomePosition(rawValue: position) ?? .one)
        var current = store.companion(at: Date())
        current.apply(action)
        store.save(current, playing: action == "play")
        return .result()
    }
}

struct HomeBackground: View {
    let image: UIImage?
    var body: some View {
        if let image {
            Image(uiImage: image).resizable()
        } else {
            ZStack {
                LinearGradient(colors: [Color(red: 0.81, green: 0.88, blue: 1),
                                        Color(red: 0.96, green: 0.94, blue: 1),
                                        Color(red: 0.75, green: 0.95, blue: 0.9)],
                               startPoint: .topLeading, endPoint: .bottomTrailing)
                RadialGradient(colors: [.white.opacity(0.82), .clear], center: .topTrailing,
                               startRadius: 2, endRadius: 185)
            }
        }
    }
}

struct HomeSurface: View {
    var shell: HomeCompanion
    let size: HomeSize
    let position: HomePosition
    var drawing: WidgetCrossing.Drawing?
    var displaySize: CGSize?
    var preview: ((String) -> Void)?
    @Environment(\.accessibilityReduceMotion) private var reduced

    @Environment(\.isLuminanceReduced) private var dimmed

    private var wide: Bool { size == .medium }
    private var compact: Bool { size == .small }

    private func portrait() -> some View {
        let pose = shell.restingPose
        let image: UIImage? = {
            let resource = Bundle.main.url(forResource: shell.id, withExtension: "png", subdirectory: "portraits/" + pose)
                ?? Bundle.main.url(forResource: shell.id, withExtension: "png", subdirectory: "portraits")
                ?? Bundle.main.url(forResource: pose, withExtension: "png", subdirectory: "characters/" + shell.id)
                ?? Bundle.main.url(forResource: "idle", withExtension: "png", subdirectory: "characters/" + shell.id)
            return resource.flatMap { UIImage(contentsOfFile: $0.path) }
        }()
        return Group {
            if let image {
                Image(uiImage: image).resizable().scaledToFit()
                    .id(shell.id + pose).transition(.opacity)
            } else { Glyph("ShellPilot", 60) }
        }
        .shadow(color: .black.opacity(0.15), radius: 3, y: 3)
    }

    @ViewBuilder private func actor(_ frame: WidgetCrossing.Drawing?, side: CGFloat) -> some View {
        if let frame {
            Image(decorative: frame.image, scale: 1)
                .resizable().scaledToFit().frame(width: side, height: side)
                .scaleEffect(x: shell.onRight ? 1 : -1, y: 1)
                .shadow(color: .black.opacity(0.12), radius: 3, y: 3)
                .contentTransition(.identity)
        } else {
            portrait().frame(width: side, height: side)
        }
    }

    private func scene(_ bounds: CGSize) -> some View {
        let top: CGFloat = size == .large && shell.tools && preview == nil ? 54 : 0
        let room = CGSize(width: bounds.width - (wide && shell.tools ? 112 : 0),
                          height: bounds.height - top - (shell.tools && !wide ? 56 : 0))
        let side = max(1, min(size == .large ? 124 : 88, min(room.width, room.height) - 12))
        let margin = side * 0.5 + 6
        let travel = max(0, room.width - 2 * margin)
        let ground = top + room.height - margin - min(12, max(0, room.height - 2 * margin) * 0.14)
        let frame = reduced || dimmed || shell.sleeping ? nil : drawing
        let progress = frame?.progress ?? 1
        let distance = shell.onRight ? progress : 1 - progress
        let lift = min(side * 0.70, max(0, ground - top - margin))
        let point = CGPoint(x: margin + travel * (0.16 + distance * 0.68),
                            y: ground - (frame?.lift ?? 0) * lift)
        return ZStack {
            actor(frame, side: side)
                .accessibilityHidden(!shell.directChat)
                .accessibilityLabel("Chat with " + shell.name)
                .allowsHitTesting(false)
            if #available(iOS 17, *), !shell.directChat {
                // Keep the intent hit region separate from the animated drawings.
                control("tools", shell.tools ? "Hide shell controls" : "Show tools") {
                    Color.clear.frame(width: side, height: side).contentShape(Rectangle())
                }
            }
        }
            .offset(x: point.x - bounds.width / 2, y: point.y - bounds.height / 2)
            .animation(reduced || dimmed ? nil : .linear(duration: preview == nil ? 0.52 : 0.12), value: point)
            .animation(reduced || dimmed ? nil : .easeInOut(duration: 0.23), value: shell.tools)
            .frame(width: bounds.width, height: bounds.height)
    }

    private func icon(_ name: String, _ tint: Color) -> some View {
        Glyph(name, 22).foregroundStyle(tint)
            .frame(width: 44, height: 44)
            .background(Color(red: 0.1, green: 0.12, blue: 0.19).opacity(0.91),
                        in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .contentShape(Rectangle())
    }

    @available(iOS 17, *)
    @ViewBuilder private func control<Label: View>(_ key: String, _ title: String, @ViewBuilder label: () -> Label) -> some View {
        if let preview {
            Button { preview(key) } label: { label() }
                .accessibilityLabel(title).accessibilityIdentifier("home.preview." + (key == "tools" && title == "Close tools" ? "close" : key))
        } else {
            Button(intent: HomeAction(key, position)) { label() }.accessibilityLabel(title)
        }
    }

    @available(iOS 17, *)
    private var tray: some View {
        let tools = control("tools", "Close tools") { icon("Tools", .white) }
        let chat = Link(destination: shell.chat) { icon("Talk", .mint) }.accessibilityLabel("Chat")
        let play = control("play", "Play") { icon("Signature", .yellow) }
        let rest = control("rest", shell.sleeping ? "Wake" : "Snooze") {
            icon(shell.sleeping ? "Light" : "Snooze", shell.sleeping ? .yellow : Color(red: 0.82, green: 0.78, blue: 1))
        }
        return Group {
            if wide {
                VStack(spacing: 6) {
                    HStack(spacing: 6) { chat; play }
                    HStack(spacing: 6) { rest; tools }
                }
            } else {
                HStack(spacing: compact ? 3 : 7) {
                    chat
                    play
                    if !compact { rest }
                    tools
                }
            }
        }
        .padding(compact ? 3 : 10)
        .frame(maxWidth: .infinity, maxHeight: .infinity,
               alignment: wide ? .trailing : .bottom)
    }

    private func surface(_ bounds: CGSize) -> some View {
        ZStack {
            scene(bounds)
            if #available(iOS 17, *), shell.tools {
                tray.transition(.opacity)
                if size == .large && preview == nil {
                    HStack(spacing: 7) {
                        Button(intent: DeployShell(position)) { icon("Deploy", .mint) }
                            .accessibilityLabel("Deploy to Lock Screen")
                        Button(intent: RecallShells()) { icon("Recall", .pink) }
                            .accessibilityLabel("Recall Live Activity")
                    }.padding(10).frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                }
            }
        }
        .buttonStyle(.plain)
        .clipped()
    }

    var body: some View {
        if let displaySize, displaySize.width > 0, displaySize.height > 0 {
            surface(displaySize)
        } else {
            GeometryReader { proxy in surface(proxy.size) }
        }
    }
}
