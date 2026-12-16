import ActivityKit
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
    var body: some View {
        if let path = Bundle.main.path(forResource: id, ofType: "png", inDirectory: "portraits"),
           let image = UIImage(contentsOfFile: path) {
            Image(uiImage: image).resizable().scaledToFit()
        } else { Image(systemName: "sparkles").resizable().scaledToFit() }
    }
}

struct StageWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "GhostShellStage", provider: Provider()) { _ in
            let tile = VStack(spacing: 5) {
                Portrait(id: "ghostshell")
                Text("GhostShell").font(.system(.headline, design: .rounded))
            }.frame(maxWidth: .infinity, maxHeight: .infinity).widgetURL(URL(string: "ghostshell://stage"))
            if #available(iOS 17, *) {
                tile.containerBackground(for: .widget) { Color.indigo.opacity(0.16) }
            } else { tile.padding(14).background(Color.indigo.opacity(0.16)) }
        }
        .configurationDisplayName("GhostShell")
        .description("Return to your companions.")
        .supportedFamilies([.systemSmall])
    }
}

struct StageActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: ShellSession.self) { context in
            HStack(spacing: 12) {
                Portrait(id: context.attributes.id).frame(width: 60, height: 60)
                VStack(alignment: .leading) {
                    Text(context.state.names).font(.headline).lineLimit(2)
                    Text(context.state.count == 1 ? "Deployed" : "Swarm").font(.caption)
                }
                Spacer()
                Link("Recall", destination: URL(string: "ghostshell://recall")!).font(.subheadline.bold())
                    .padding(12).background(.thinMaterial, in: RoundedRectangle(cornerRadius: 14))
            }.padding(14).widgetURL(URL(string: "ghostshell://stage/" + context.attributes.id))
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Portrait(id: context.attributes.id).frame(width: 48, height: 48)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Link("Recall", destination: URL(string: "ghostshell://recall")!).padding(8)
                }
                DynamicIslandExpandedRegion(.bottom) { Text(context.state.names).font(.headline) }
            } compactLeading: {
                Portrait(id: context.attributes.id).frame(width: 22, height: 22)
            } compactTrailing: {
                Text("\(context.state.count)").bold()
            } minimal: {
                Portrait(id: context.attributes.id)
            }.widgetURL(URL(string: "ghostshell://stage/" + context.attributes.id))
        }
    }
}
