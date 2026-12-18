import ActivityKit
import AppIntents
import WidgetKit
import SwiftUI

@main
struct ShellWidgets: WidgetBundle {
    var body: some Widget { StageWidget(); StageActivity() }
}

struct Entry: TimelineEntry {
    let date: Date
    let companion: HomeCompanion
    var position: HomePosition = .one
    var wallpaper: UIImage?
    var drawing: WidgetCrossing.Drawing?
    var displaySize: CGSize?
}

private extension WidgetFamily {
    var homeSize: HomeSize? {
        switch self {
        case .systemSmall: return .small
        case .systemMedium: return .medium
        case .systemLarge: return .large
        default: return nil
        }
    }
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), companion: HomeCompanion()) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        completion(Entry(date: Date(), companion: HomeStore(position: .one).companion))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(homeTimeline(context.family, context.displaySize, context.isPreview, .one))
    }
}

@available(iOS 17, *)
extension HomePosition: AppEnum {
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Position"
    static var caseDisplayRepresentations: [HomePosition: DisplayRepresentation] = [
        .one: "Position 1", .two: "Position 2", .three: "Position 3", .four: "Position 4"
    ]
}

@available(iOS 17, *)
struct HomeConfiguration: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Wallpaper position"
    static var description = IntentDescription("Choose the matching position saved in GhostShell.")
    @Parameter(title: "Position", default: .one) var position: HomePosition
}

@available(iOS 17, *)
struct PositionedProvider: AppIntentTimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), companion: HomeCompanion()) }
    func snapshot(for configuration: HomeConfiguration, in context: Context) async -> Entry {
        let store = HomeStore(position: configuration.position)
        return Entry(date: Date(), companion: store.companion, position: configuration.position)
    }
    func timeline(for configuration: HomeConfiguration, in context: Context) async -> Timeline<Entry> {
        homeTimeline(context.family, context.displaySize, context.isPreview, configuration.position)
    }
}

// The system's glass rim is outside the app's view hierarchy. On full-colour
// Home Screen crops, lower the luminance under its two brightest reflections.
// Keep the saved crop unchanged and leave the vertical edges alone.
private func softenedWallpaper(_ original: UIImage, size: CGSize) -> UIImage {
    guard #available(iOS 26, *), let source = original.cgImage, size.height > 0 else { return original }
    let w = source.width, h = source.height
    let scale = CGFloat(h) / size.height
    guard (1.5...3.5).contains(scale), h > 40, w > 40,
          let bitmap = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                 space: source.colorSpace ?? CGColorSpaceCreateDeviceRGB(),
                                 bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
          let data = bitmap.data?.assumingMemoryBound(to: UInt8.self) else { return original }
    bitmap.draw(source, in: CGRect(x: 0, y: 0, width: w, height: h))
    let falloff: [CGFloat] = [70, 48, 30, 10, 7, 5, 4, 3, 2, 1]
    for inset in 0..<Int(ceil(3.33 * scale)) {
        let index = min(falloff.count - 1, Int((CGFloat(inset) + 0.5) * 3 / scale))
        for x in 0..<w {
            let edge = CGFloat(min(x, w - 1 - x)) / scale
            let amount = Int(falloff[index] * min(1, max(0, (edge - 12) / 20)))
            for y in [inset, h - 1 - inset] {
                let offset = (y * w + x) * 4
                for channel in offset..<(offset + 3) {
                    data[channel] = UInt8(max(0, Int(data[channel]) - amount))
                }
            }
        }
    }
    guard let image = bitmap.makeImage() else { return original }
    return UIImage(cgImage: image)
}

private func homeTimeline(_ family: WidgetFamily, _ displaySize: CGSize, _ preview: Bool,
                          _ position: HomePosition) -> Timeline<Entry> {
    let now = Date()
    let store = HomeStore(position: position)
    let current = store.companion
    let size = family.homeSize
    if let size, !preview { HomeStore.remember(displaySize, for: size) }
    let image = size.flatMap { store.image($0) }.map { softenedWallpaper($0, size: displaySize) }
    func entry(_ date: Date, _ state: HomeCompanion, _ drawing: WidgetCrossing.Drawing? = nil) -> Entry {
        Entry(date: date, companion: state, position: position, wallpaper: image, drawing: drawing, displaySize: displaySize)
    }
    guard size != nil, !preview, !current.sleeping else {
        return Timeline(entries: [entry(now, current)], policy: .never)
    }
    if !current.canRoam {
        if current.tools, let start = store.playStart, now.timeIntervalSince(start) < WidgetCrossing.timelineDuration,
           let run = WidgetCrossing.load(current.id) {
            let stops = run.stops(starting: start, detailed: true)
            let visible = stops.lastIndex(where: { $0.0 <= now }) ?? 0
            return Timeline(entries: stops[visible...].map { entry($0.0, current, $0.1) }, policy: .never)
        }
        return Timeline(entries: [entry(now, current)], policy: .never)
    }
    let route = store.route(at: now)
    let run = WidgetCrossing.load(current.id)
    var entries = [entry(now, current.entry(after: route.ticks(at: now)))]
    for (index, date) in route.dates(from: now).dropFirst().enumerated() {
        let state = current.entry(after: route.ticks(at: date))
        if let run {
            entries += run.stops(starting: date, detailed: index == 0).map { entry($0.0, state, $0.1) }
        } else {
            entries.append(entry(date, state))
        }
    }
    return Timeline(entries: entries, policy: .atEnd)
}

struct Portrait: View {
    let id: String
    var resting = false
    private var portraitPath: String? {
        let form = HomeStore.defaults?.string(forKey: "portrait." + id) ?? "baby"
        let expanded = id + "-" + form
        if let portrait = Bundle.main.path(forResource: expanded, ofType: "png",
                                           inDirectory: resting ? "portraits/resting" : "portraits") {
            return portrait
        }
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

private struct HomeTile: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var rendering
    let entry: Entry

    @ViewBuilder private var content: some View {
        let shell = entry.companion
        if let size = family.homeSize {
            HomeSurface(shell: shell, size: size, position: entry.position, drawing: entry.drawing, displaySize: entry.displaySize)
        } else if family == .accessoryCircular {
            Portrait(id: shell.id, resting: shell.sleeping)
                .accessibilityLabel("Chat with " + shell.name)
        } else {
            HStack(spacing: 6) {
                Portrait(id: shell.id, resting: shell.sleeping).frame(width: 48, height: 48)
                VStack(alignment: .leading, spacing: 3) {
                    Text(shell.name).font(.headline).lineLimit(1).minimumScaleFactor(0.75)
                    HStack(spacing: 4) { Glyph("Talk", 14); Text("Chat").font(.caption.bold()) }
                }
            }.frame(maxWidth: .infinity, alignment: .leading)
        }
    }
    @ViewBuilder private var background: some View {
        if family.homeSize != nil && rendering == .fullColor { HomeBackground(image: entry.wallpaper) }
        else { Color.clear }
    }
    var body: some View {
        Group {
            if #available(iOS 17, *) {
                if family.homeSize != nil, rendering == .fullColor, let wallpaper = entry.wallpaper {
                    // Keep the wallpaper in the full-bleed image layer.
                    content.background { HomeBackground(image: wallpaper) }
                        .containerBackground(for: .widget) { Color.clear }
                } else {
                    content.containerBackground(for: .widget) { background }
                }
            } else { content.background(background) }
        }
        .widgetURL(entry.companion.chat)
    }
}

struct StageWidget: Widget {
    private func configuration() -> some WidgetConfiguration {
        if #available(iOS 17, *) {
            return AppIntentConfiguration(kind: HomeStore.kind, intent: HomeConfiguration.self, provider: PositionedProvider()) {
                HomeTile(entry: $0)
            }.contentMarginsDisabled()
        } else {
            return StaticConfiguration(kind: HomeStore.kind, provider: Provider()) { HomeTile(entry: $0) }
        }
    }
    var body: some WidgetConfiguration {
        configuration()
            .configurationDisplayName("GhostShell")
            .description("Tap your shell for tools or choose direct chat in GhostShell.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular])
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
            let state = context.state
            VStack(spacing: 5) {
                HStack(spacing: 10) {
                    Portrait(id: context.attributes.id, resting: state.resting).frame(width: 52, height: 52)
                    Text(state.count > 1 ? "Swarm · " + String(state.count) : state.names)
                        .font(.system(.headline, design: .rounded, weight: .bold)).lineLimit(1)
                    Spacer(minLength: 4)
                    Text(state.resting ? "Snoozing" : "Deployed").font(.subheadline.weight(.medium))
                        .foregroundStyle(state.resting ? IslandColor.lilac : IslandColor.mint)
                }.padding(.horizontal, 12)
                IslandTray(id: context.attributes.id, resting: state.resting)
            }
            .padding(9)
            .foregroundStyle(.white)
            .activityBackgroundTint(Color(white: 0.06))
            .widgetURL(URL(string: "ghostshell://chat/" + context.attributes.id))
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
