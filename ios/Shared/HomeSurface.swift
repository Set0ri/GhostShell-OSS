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
        store.save(current)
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
    var preview: ((String) -> Void)?
    @Environment(\.accessibilityReduceMotion) private var reduced

    private var wide: Bool { size == .medium }
    private var compact: Bool { size == .small }

    private func portrait() -> some View {
        let pose = shell.spot.pose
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

    private func scene(_ bounds: CGSize) -> some View {
        let top: CGFloat = size == .large && shell.tools && preview == nil ? 54 : 0
        let room = CGSize(width: bounds.width - (wide && shell.tools ? 112 : 0),
                          height: bounds.height - top - (shell.tools && !wide ? 56 : 0))
        let side = max(1, min(size == .large ? 124 : 88, min(room.width, room.height) - 12))
        let margin = side * 0.5 + 6
        let y = margin + max(0, room.height - 2 * margin) * shell.spot.y
        let inset = !shell.tools && y + margin > room.height - 54 ? CGFloat(50) : 0
        let point = CGPoint(x: margin + max(0, room.width - 2 * margin - inset) * shell.spot.x, y: y + top)
        return portrait().frame(width: side, height: side)
            .position(point)
            .animation(reduced ? nil : .easeInOut(duration: 0.75), value: point)
            .frame(width: bounds.width, height: bounds.height)
            .contentShape(Rectangle())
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
                .accessibilityLabel(title).accessibilityIdentifier("home.preview." + key)
        } else {
            Button(intent: HomeAction(key, position)) { label() }.accessibilityLabel(title)
        }
    }

    @available(iOS 17, *)
    private var tray: some View {
        let tools = control("tools", shell.tools ? "Close tools" : "Show tools") { icon("Tools", .white) }
        let chat = Link(destination: shell.chat) { icon("Talk", .mint) }.accessibilityLabel("Chat")
        let play = control("play", "Play") { icon("Signature", .yellow) }
        let rest = control("rest", shell.sleeping ? "Wake" : "Snooze") {
            icon(shell.sleeping ? "Light" : "Snooze", shell.sleeping ? .yellow : Color(red: 0.82, green: 0.78, blue: 1))
        }
        return Group {
            if !shell.tools {
                tools
            } else if wide {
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
        .padding(shell.tools && compact ? 3 : 10)
        .frame(maxWidth: .infinity, maxHeight: .infinity,
               alignment: shell.tools ? (wide ? .trailing : .bottom) : .bottomTrailing)
    }

    var body: some View {
        GeometryReader { proxy in
            ZStack {
                if #available(iOS 17, *), !shell.directChat {
                    control("tools", shell.name + " tools") { scene(proxy.size) }
                } else {
                    scene(proxy.size).accessibilityElement(children: .ignore).accessibilityLabel("Chat with " + shell.name)
                }
                if #available(iOS 17, *) {
                    tray
                    if size == .large && shell.tools && preview == nil {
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
        }
        .clipped()
    }
}
