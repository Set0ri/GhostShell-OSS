import ActivityKit
import AppIntents
import WidgetKit
import SwiftUI

@main
struct ShellWidgets: WidgetBundle {
    var body: some Widget { StageWidget(); StageActivity() }
}

struct Entry: TimelineEntry { let date: Date }
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(placeholder(in: context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(Timeline(entries: [placeholder(in: context)], policy: .never))
    }
}

struct Portrait: View {
    let id: String
    var resting = false
    private var portraitPath: String? {
        if resting, let asleep = Bundle.main.path(forResource: id, ofType: "png", inDirectory: "portraits/resting") {
            return asleep
        }
        return Bundle.main.path(forResource: id, ofType: "png", inDirectory: "portraits")
    }
    var body: some View {
        if let path = portraitPath, let image = UIImage(contentsOfFile: path) {
            Image(uiImage: image).resizable().scaledToFit()
        } else { Image(systemName: "sparkles").resizable().scaledToFit() }
    }
}

struct StageWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GhostShellStage", provider: Provider()) { _ in
            let tile = VStack(spacing: 5) {
                Portrait(id: "ghostshell").accessibilityLabel("Open chat")
                if #available(iOS 17, *) {
                    HStack(spacing: 8) {
                        Button(intent: DeployShell()) { Text("Deploy").font(.caption.bold()).frame(minHeight: 28) }
                            .buttonStyle(.borderedProminent).tint(.indigo)
                        Button(intent: RecallShells()) { Image(systemName: "power").frame(minHeight: 28) }
                            .buttonStyle(.bordered).accessibilityLabel("Recall")
                    }
                } else { Text("GhostShell").font(.headline) }
            }.frame(maxWidth: .infinity, maxHeight: .infinity).widgetURL(URL(string: "ghostshell://chat"))
            if #available(iOS 17, *) {
                tile.containerBackground(for: .widget) { Color.indigo.opacity(0.16) }
            } else { tile.padding(14).background(Color.indigo.opacity(0.16)) }
        }
        .configurationDisplayName("GhostShell")
        .description("Chat with your companion.")
        .supportedFamilies([.systemSmall])
    }
}

struct SessionButtons: View {
    let id: String
    let resting: Bool
    var body: some View {
        HStack(spacing: 8) {
            if #available(iOS 17, *) {
                Button(intent: RestShells(id, resting: !resting)) {
                    Image(systemName: resting ? "sun.max.fill" : "moon.zzz.fill").frame(width: 28, height: 34)
                }.accessibilityLabel(resting ? "Wake" : "Snooze").buttonStyle(.bordered).tint(.cyan)
                Button(intent: RecallShells()) {
                    Image(systemName: "power").frame(width: 28, height: 34)
                }.accessibilityLabel("Recall").buttonStyle(.bordered).tint(.pink)
            } else { Link("Recall", destination: URL(string: "ghostshell://recall")!) }
        }
    }
}

private enum IslandColor {
    static let mint = Color(red: 0.54, green: 0.94, blue: 0.82)
    static let lilac = Color(red: 0.78, green: 0.75, blue: 1)
    static let sun = Color(red: 1, green: 0.84, blue: 0.53)
    static let coral = Color(red: 1, green: 0.66, blue: 0.62)
    static let surface = Color(white: 0.15)
}

private struct IslandTray: View {
    let id: String
    let resting: Bool

    private func tile(_ icon: String, tint: Color, title: String? = nil) -> some View {
        HStack(spacing: 7) {
            Glyph(icon, 23)
            if let title {
                Text(title).font(.system(.subheadline, design: .rounded, weight: .bold)).lineLimit(1)
            }
        }
        .foregroundStyle(tint)
        .frame(maxWidth: .infinity, minHeight: 44)
        .background(title == nil ? IslandColor.surface : tint.opacity(0.18),
                    in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .contentShape(Rectangle())
    }

    var body: some View {
        HStack(spacing: 8) {
            Link(destination: URL(string: "ghostshell://chat/" + id)!) {
                tile("Talk", tint: IslandColor.mint, title: "Chat")
            }.accessibilityLabel("Chat")
            // The two secondary actions together take the same width as Chat.
            HStack(spacing: 8) {
                if #available(iOS 17, *) {
                    Button(intent: RestShells(id, resting: !resting)) {
                        tile(resting ? "Light" : "Snooze", tint: resting ? IslandColor.sun : IslandColor.lilac)
                    }.accessibilityLabel(resting ? "Wake" : "Snooze")
                    Button(intent: RecallShells()) {
                        tile("Recall", tint: IslandColor.coral)
                    }.accessibilityLabel("Recall")
                } else {
                    Link(destination: URL(string: "ghostshell://recall")!) {
                        tile("Recall", tint: IslandColor.coral)
                    }.accessibilityLabel("Recall")
                }
            }.frame(maxWidth: .infinity)
        }
        .buttonStyle(.plain)
        .padding(.horizontal, 6)
        .padding(.top, 7)
        .padding(.bottom, 4)
    }
}

struct StageActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: ShellSession.self) { context in
            HStack(spacing: 12) {
                Portrait(id: context.attributes.id).frame(width: 60, height: 60)
                VStack(alignment: .leading) {
                    Text(context.state.names).font(.headline).lineLimit(2)
                    Text(context.state.resting ? "Snoozing" : (context.state.count == 1 ? "Deployed" : "Swarm")).font(.caption)
                }
                Spacer()
                SessionButtons(id: context.attributes.id, resting: context.state.resting)
            }.padding(14).widgetURL(URL(string: "ghostshell://chat/" + context.attributes.id))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading, priority: 1) {
                    HStack(spacing: 3) {
                        Portrait(id: context.attributes.id, resting: context.state.resting)
                            .frame(width: 44, height: 44)
                            .background(RadialGradient(
                                colors: [(context.state.resting ? IslandColor.lilac : IslandColor.mint).opacity(0.26), .clear],
                                center: .center, startRadius: 5, endRadius: 22))
                        Text(context.state.count > 1 ? "Swarm · \(context.state.count)" : context.state.names)
                            .font(.system(.subheadline, design: .rounded, weight: .bold))
                            .foregroundStyle(.white)
                            .lineLimit(context.state.count == 1 && context.state.names.contains(" ") ? 2 : 1)
                            .minimumScaleFactor(0.75)
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(Text(context.state.names))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    HStack(spacing: 6) {
                        Circle().frame(width: 6, height: 6)
                        Text(context.state.resting ? "Snoozing" : "Deployed")
                            .font(.system(.footnote, design: .rounded, weight: .semibold))
                            .lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .foregroundStyle(context.state.resting ? IslandColor.lilac : IslandColor.mint)
                    .frame(height: 44).padding(.trailing, 8)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    IslandTray(id: context.attributes.id, resting: context.state.resting)
                }
            } compactLeading: {
                Portrait(id: context.attributes.id).frame(width: 22, height: 22)
            } compactTrailing: {
                if context.state.resting { Image(systemName: "moon.zzz.fill") }
                else { Text("\(context.state.count)").bold() }
            } minimal: {
                Portrait(id: context.attributes.id)
            }.widgetURL(URL(string: "ghostshell://chat/" + context.attributes.id))
        }
    }
}
