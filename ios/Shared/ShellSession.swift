import ActivityKit
import AppIntents
import Foundation

@available(iOS 16.2, *)
struct ShellSession: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var names: String
        var count: Int
        var resting = false
    }
    var ids: [String]
    var id: String { ids.first ?? "ghostshell" }

    @MainActor private static var running: Activity<ShellSession>?
    @MainActor static var current: Activity<ShellSession>? {
        if let running, running.activityState == .active || running.activityState == .stale { return running }
        return Activity<ShellSession>.activities.first { $0.activityState == .active || $0.activityState == .stale }
    }
    @MainActor static func endAll() async {
        let mostRecent = running
        running = nil
        if let mostRecent { await mostRecent.end(nil, dismissalPolicy: .immediate) }
        for item in Activity<ShellSession>.activities where item.id != mostRecent?.id {
            await item.end(nil, dismissalPolicy: .immediate)
        }
    }
    @MainActor static func start(ids: [String], names: String) throws {
        let state = ContentState(names: names, count: ids.count)
        running = try Activity<ShellSession>.request(attributes: ShellSession(ids: ids),
            content: ActivityContent(state: state, staleDate: nil), pushType: nil)
    }
}

// LiveActivityIntent runs in the host app process, including when invoked by a widget.
@available(iOS 17, *)
struct DeployShell: LiveActivityIntent {
    static var title: LocalizedStringResource = "Deploy shell"
    static var description = IntentDescription("Deploy the last selected companion to the Dynamic Island and Lock Screen.")
    @Parameter(title: "Widget position") var position: String?
    init() {}
    init(_ slot: HomePosition) { self.position = slot.id }

    @MainActor func perform() async throws -> some IntentResult & ProvidesDialog {
        let prefs = UserDefaults.standard
        guard prefs.object(forKey: "live") == nil || prefs.bool(forKey: "live"), ActivityAuthorizationInfo().areActivitiesEnabled else {
            return .result(dialog: "Enable Live Activities in GhostShell and iOS Settings first.")
        }
        if ShellSession.current == nil {
            let widget = position.flatMap { HomePosition(rawValue: $0) }.map { HomeStore(position: $0).companion }
            let id = widget?.id ?? prefs.string(forKey: "shell") ?? "ghostshell"
            let name = widget?.name ?? prefs.string(forKey: "shellName") ?? "GhostShell"
            try ShellSession.start(ids: [id], names: name)
        }
        prefs.removeObject(forKey: "pendingRecall")
        prefs.set(true, forKey: "refreshLive")
        return .result(dialog: "Deployed.")
    }
}

@available(iOS 17, *)
struct RecallShells: LiveActivityIntent {
    static var title: LocalizedStringResource = "Recall shells"
    @MainActor func perform() async throws -> some IntentResult {
        // ActivityKit can acknowledge dismissal after the app has resumed.
        let prefs = UserDefaults.standard
        let session = ShellSession.current?.id
        prefs.set(true, forKey: "pendingRecall")
        prefs.removeObject(forKey: "refreshLive")
        NotificationCenter.default.post(name: .shellRecallRequested, object: session)
        await ShellSession.endAll()
        return .result()
    }
}

@available(iOS 17, *)
struct RestShells: LiveActivityIntent {
    static var title: LocalizedStringResource = "Set shell rest"
    @Parameter(title: "Resting") var resting: Bool
    @Parameter(title: "Shell") var shell: String

    init() {}
    init(_ id: String, resting: Bool) {
        self.shell = id
        self.resting = resting
    }
    @MainActor func perform() async throws -> some IntentResult {
        if let item = ShellSession.current, item.attributes.id == shell {
            var state = item.content.state
            state.resting = resting
            await item.update(ActivityContent(state: state, staleDate: nil))
            UserDefaults.standard.set(true, forKey: "refreshLive")
            NotificationCenter.default.post(name: .shellRestRequested, object: resting)
        }
        return .result()
    }
}

extension Notification.Name {
    static let shellRecallRequested = Notification.Name("GhostShell.RecallRequested")
    static let shellRestRequested = Notification.Name("GhostShell.RestRequested")
}
