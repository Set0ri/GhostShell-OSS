import SwiftUI

/// The foreground app owns one session. Live Activities and App Intents only need
/// the small deployment snapshot and their transient commands in UserDefaults.
@MainActor final class RuntimeProfile: ObservableObject {
    static let shared = RuntimeProfile()
    private static let keys = ["shell", "shellName", "live", "roofs", "nightMode", "localAI",
        "singleCard", "floatOnDeploy", "physical_engine", "physical_behavior",
        "window_exploration", "social_encounters"]
    @Published private(set) var values: [String: Any]

    private init() {
        let prefs = UserDefaults.standard
        let old = prefs.persistentDomain(forName: Bundle.main.bundleIdentifier ?? "") ?? [:]
        let initial = old.filter { Self.keys.contains($0.key) && ($0.value is Bool || $0.value is String) }
        let file = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("companion.json")
        values = GhostRuntime.shared?.profile("runtime.profile.open",
            ["path": file.path, "initial": initial]) ?? initial
        // XCTest and launch arguments override disk settings for this run only.
        let arguments = prefs.volatileDomain(forName: UserDefaults.argumentDomain)
        for key in Self.keys where arguments[key] != nil {
            if ["shell", "shellName", "physical_behavior", "window_exploration", "social_encounters"].contains(key) {
                values[key] = prefs.string(forKey: key)
            } else {
                values[key] = prefs.bool(forKey: key)
            }
        }
    }

    func set(_ patch: [String: Any]) {
        guard let saved = GhostRuntime.shared?.profile("runtime.profile.patch", patch) else {
            print("Could not save companion settings. Original profile preserved.")
            return
        }
        for key in patch.keys {
            values[key] = saved[key]
            if key == "live" || key == "shell" || key == "shellName" {
                UserDefaults.standard.set(saved[key], forKey: key)
            }
        }
    }
}

@MainActor @propertyWrapper struct RuntimeSetting<Value>: DynamicProperty {
    @ObservedObject private var profile = RuntimeProfile.shared
    private let key: String
    private let fallback: Value

    init(wrappedValue: Value, _ key: String) {
        self.key = key
        self.fallback = wrappedValue
    }
    var wrappedValue: Value {
        get { profile.values[key] as? Value ?? fallback }
        nonmutating set { profile.set([key: newValue]) }
    }
    var projectedValue: Binding<Value> {
        Binding(get: { wrappedValue }, set: { wrappedValue = $0 })
    }
}
