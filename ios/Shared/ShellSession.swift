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

    static var current: Activity<ShellSession>? {
        Activity<ShellSession>.activities.first { $0.activityState == .active || $0.activityState == .stale }
    }
    static func endAll() async {
        for item in Activity<ShellSession>.activities {
            await item.end(nil, dismissalPolicy: .immediate)
        }
    }
    static func start(ids: [String], names: String) throws {
        let state = ContentState(names: names, count: ids.count)
        _ = try Activity<ShellSession>.request(attributes: ShellSession(ids: ids),
            content: ActivityContent(state: state, staleDate: nil), pushType: nil)
    }
}

// LiveActivityIntent runs in the host app process, including when invoked by a widget.
@available(iOS 17, *)
struct DeployShell: LiveActivityIntent {
    static var title: LocalizedStringResource = "Deploy shell"
    static var description = IntentDescription("Deploy the last selected companion to the Dynamic Island and Lock Screen.")
    func perform() async throws -> some IntentResult & ProvidesDialog {
        let prefs = UserDefaults.standard
        guard prefs.object(forKey: "live") as? Bool != false, ActivityAuthorizationInfo().areActivitiesEnabled else {
            return .result(dialog: "Enable Live Activities in GhostShell and iOS Settings first.")
        }
        if ShellSession.current == nil {
            let id = prefs.string(forKey: "shell") ?? "ghostshell"
            try ShellSession.start(ids: [id], names: prefs.string(forKey: "shellName") ?? "GhostShell")
        }
        prefs.set(true, forKey: "refreshLive")
        return .result(dialog: "Deployed.")
    }
}

@available(iOS 17, *)
struct RecallShells: LiveActivityIntent {
    static var title: LocalizedStringResource = "Recall shells"
    func perform() async throws -> some IntentResult {
        await ShellSession.endAll()
        UserDefaults.standard.set(true, forKey: "refreshLive")
        return .result()
    }
}

@available(iOS 17, *)
struct RestShells: LiveActivityIntent {
    static var title: LocalizedStringResource = "Snooze or wake shells"
    func perform() async throws -> some IntentResult {
        if let item = ShellSession.current {
            var state = item.content.state
            state.resting.toggle()
            await item.update(ActivityContent(state: state, staleDate: nil))
            UserDefaults.standard.set(true, forKey: "refreshLive")
        }
        return .result()
    }
}
