import SwiftUI
import ImageIO

struct StageLedges: PreferenceKey {
    static let defaultValue: [String: CGRect] = [:]
    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue(), uniquingKeysWith: { _, latest in latest })
    }
}

struct FloatingStage: View {
    @Binding var ledges: [String: CGRect]
    @Environment(\.scenePhase) private var phase
    @RuntimeSetting("physical_behavior") private var movement = "character"
    @RuntimeSetting("window_exploration") private var exploration = "balanced"
    @RuntimeSetting("social_encounters") private var encounters = "natural"
    @State private var memories: [String: GhostRuntime.Memory] = [:]
    @State private var clips: [String: Set<String>] = [:]
    @State private var automatic: [String: String] = [:]
    @State private var paths: [String: GSTravel] = [:]
    @State private var anchors: [String: String] = [:]
    @State private var facesLeft: [String: Bool] = [:]
    @State private var nextSocial = 0.0
    @State private var changed = 0.0
    @EnvironmentObject var stage: Stage
    @Environment(\.accessibilityReduceMotion) var reduced
    @State private var locations: [String: CGPoint] = [:]
    @State private var drag: Shell?
    @State private var nearRecall = false

    private func center(_ shell: Shell, _ size: CGSize) -> CGPoint {
        let index = stage.deployed.firstIndex(of: shell) ?? 0
        let x = stage.deployed.count == 1 ? 0.80 : (CGFloat(index) + 0.5) / CGFloat(stage.deployed.count)
        let parked = stage.page == .shells && stage.deployed.count == 1
        let point = locations[shell.id] ?? CGPoint(x: parked ? 0.84 : x, y: parked ? min(0.68, 335 / max(1, size.height)) : 0.75)
        let padding = (stage.sizes[shell.id] ?? 87) * 0.5
        let bottom: CGFloat = stage.page == .chat ? 160 : 85
        return CGPoint(x: max(padding, min(size.width - padding, point.x * size.width)),
                       y: max(padding, min(size.height - bottom - padding, point.y * size.height)))
    }

    var body: some View {
        GeometryReader { geo in
            let box = geo.size
            let target = CGPoint(x: box.width / 2, y: box.height - 52)
            ZStack(alignment: .topLeading) {
                if stage.openTray != nil {
                    Color.clear.contentShape(Rectangle()).onTapGesture { stage.openTray = nil }
                }
                ForEach(stage.deployed) { shell in
                    let point = center(shell, box)
                    let side = stage.sizes[shell.id] ?? 87
                    let held = drag == shell
                    let isFixed = stage.pinned.contains(shell.id)
                    let manual = stage.actions[shell.id]
                    let action = automatic[shell.id] ?? manual ?? "idle"
                    if !held && !isFixed && stage.page == .shells {
                        Ellipse().fill(.black.opacity(0.16)).blur(radius: 5)
                            .frame(width: side * 0.55, height: 9)
                            .position(x: point.x, y: point.y + side * 0.38)
                            .allowsHitTesting(false)
                    }
                    ZStack {
                        ShellActor(shell: shell, action: held && shell.url("dragged") != nil ? "dragged" : action)
                            .frame(width: side, height: side)
                            .background { ArrivalHalo(shell: shell) }
                            .shadow(color: .black.opacity(0.22), radius: held ? 12 : 4, y: held ? 10 : 3)
                            .scaleEffect(x: (manual ?? "idle") == "idle" && facesLeft[shell.id] == true && !held ? -1 : 1, y: 1)
                            .scaleEffect(held && !reduced ? 1.08 : 1)
                            .allowsHitTesting(false)
                            .accessibilityHidden(true)

                        // Keep a single square target as the artwork changes frames,
                        // turns, or plays its landing halo.
                        Color.clear
                            .frame(width: side, height: side)
                            .contentShape(Rectangle())
                            .gesture(shellPress(shell))
                            .accessibilityElement(children: .ignore)
                            .accessibilityAddTraits(.isButton)
                            .accessibilityIdentifier("floating." + shell.id)
                            .accessibilityLabel("Chat with " + shell.name)
                            .accessibilityHint("Hold for tools")
                            .accessibilityAction { stage.talk(to: shell) }
                            .accessibilityAction(named: "Tools") { toggle(shell) }
                            .accessibilityAction(named: "Recall") { stage.recall(shell) }
                            .simultaneousGesture(DragGesture(minimumDistance: 7, coordinateSpace: .named("flight"))
                                .onChanged { value in
                                    guard !isFixed else { return }
                                    cancel(shell.id)
                                    drag = shell
                                    stage.openTray = nil
                                    let point = value.location
                                    nearRecall = hypot(target.x - point.x, target.y - point.y) < 63
                                    locations[shell.id] = CGPoint(x: point.x / max(1, box.width), y: point.y / max(1, box.height))
                                }.onEnded { _ in
                                    if drag == shell && nearRecall { stage.recall(shell) }
                                    else if drag == shell { MobileGrowth.shared.earn(shell.id, "play") }
                                    drag = nil
                                    nearRecall = false
                                })
                    }
                    .position(held && nearRecall ? target : point)
                    .transition(.scale(scale: 0.55).combined(with: .opacity))
                }
                if drag != nil {
                    Glyph("Recall", 28).foregroundStyle(.white)
                        .frame(width: 60, height: 60)
                        .background(nearRecall ? Color.red : Color.black.opacity(0.68), in: Circle())
                        .scaleEffect(nearRecall ? 1.22 : 1)
                        .position(target).allowsHitTesting(false)
                }
                if let shell = stage.openTray, stage.deployed.contains(shell) {
                    let point = center(shell, box)
                    let up = point.y > 215
                    let y = up ? point.y - 129 : point.y + 129
                    let inset = ShellTray.width / 2 + 8
                    ShellTray(shell: shell)
                        .position(x: min(box.width - inset, max(inset, point.x)), y: min(max(68, y), max(68, box.height - 151)))
                        .transition(.scale(scale: 0.88, anchor: up ? .bottom : .top).combined(with: .opacity))
                }
            }
            .frame(width: box.width, height: box.height, alignment: .topLeading)
            .coordinateSpace(name: "flight")
            .onChange(of: ledges) { _ in
                changed = ProcessInfo.processInfo.systemUptime
                for id in Array(anchors.keys) { cancel(id) }
            }
            .onChange(of: box) { _ in resetMotion() }
            .onChange(of: stage.actions) { actions in
                for id in actions.keys { cancel(id) }
            }
            .onChange(of: stage.page) { _ in resetMotion() }
            .onChange(of: stage.openTray) { _ in resetMotion() }
            .onChange(of: phase) { _ in resetMotion() }
            .task(id: "\(box)-\(phase)-\(reduced)") {
                while !Task.isCancelled {
                    if !stage.deployed.isEmpty && phase == .active { update(box) }
                    try? await Task.sleep(nanoseconds: paths.isEmpty ? 250_000_000 : 33_333_333)
                }
            }
            .animation(reduced ? nil : .spring(response: 0.34, dampingFraction: 0.8), value: stage.deployed)
            .animation(reduced ? nil : .spring(response: 0.25, dampingFraction: 0.8), value: stage.openTray)
        }
        .onChange(of: stage.deployed) { shells in
            resetMotion()
            locations = locations.filter { key, _ in shells.contains { $0.id == key } }
        }
    }

    private func cancel(_ id: String) {
        if anchors[id] != nil { locations[id] = nil }
        anchors[id] = nil
        automatic[id] = nil
        paths[id] = nil
        memories[id] = nil
        facesLeft[id] = nil
    }

    private func resetMotion() {
        for id in Array(memories.keys) { cancel(id) }
    }

    private func update(_ size: CGSize) {
        guard size.width >= 1, size.height >= 1 else { return }
        guard RuntimeProfile.shared.values["physical_engine"] as? Bool != false,
              let policy = GhostRuntime.shared else { return }
        guard !reduced, movement != "still", stage.openTray == nil, stage.sceneShell == nil,
              stage.page != .chat, stage.page != .settings else {
            if !memories.isEmpty { resetMotion() }
            return
        }
        let now = ProcessInfo.processInfo.systemUptime
        let candidates = stage.deployed.filter { !stage.pinned.contains($0.id) && drag != $0 && (stage.actions[$0.id] ?? "idle") == "idle" }
        for shell in stage.deployed {
            let id = shell.id
            guard candidates.contains(shell) else {
                if memories[id] != nil { cancel(id) }
                continue
            }
            if let travel = paths[id] {
                let pos = ghostshell_position(travel, now)
                locations[id] = CGPoint(x: pos.x / size.width, y: pos.y / size.height)
                if now < travel.began + travel.seconds { continue }
                paths[id] = nil
                automatic[id] = nil
            }
            guard var memory = memories[id] else {
                var initial = GhostRuntime.Memory()
                initial.next = now + Double.random(in: 3...7)
                memories[id] = initial
                if clips[id] == nil {
                    clips[id] = Set(policy.roles.filter { role in
                        guard let url = shell.url(role), url.deletingPathExtension().lastPathComponent == role,
                              let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return false }
                        return CGImageSourceGetCount(source) > 1
                    })
                }
                continue
            }
            if now < memory.next { continue }
            let point = center(shell, size)
            let side = stage.sizes[id] ?? 87
            var duration = 4.0
            if memory.remaining.isEmpty {
                automatic[id] = nil
                if anchors[id] != nil {
                    // Return from the card with an authored jump before roaming again.
                    anchors[id] = nil
                    paths[id] = ghostshell_travel(GSPoint(x: point.x, y: point.y), size.width,
                        size.height, side, GSPoint(x: 0, y: -1), 3, now, false)
                    automatic[id] = "jump"
                    memory.next = now + 1.4
                    memories[id] = memory
                    continue
                }
                let edge = ledges.filter { _, r in
                    r.width >= side && r.minY > side * 1.6 && r.maxX <= size.width && r.minX >= 0 &&
                    r.minY < size.height - 105 && abs(r.midX - point.x) < side * 2.8
                }.randomElement()
                let available = candidates.filter { other in
                    other != shell && paths[other.id] == nil && anchors[other.id] == nil &&
                    automatic[other.id] == nil && memories[other.id] != nil
                }
                let greeting = now >= nextSocial && encounters != "off" && !available.isEmpty
                    ? policy.greeting(x: Double(point.x), width: Double(side),
                        peers: available.map { other in
                            ["x": Double(center(other, size).x), "roles": Array(clips[other.id] ?? [])] as [String: Any]
                        }, frequent: encounters == "frequent") : nil
                let surfaces = edge != nil && now - changed >= 4 && exploration != "edges" && anchors.isEmpty
                let peers = greeting != nil
                let profile = movement == "character" ? (["orbi_pink", "viper"].contains(id) ? "active" :
                    ["vesper", "cyra"].contains(id) ? "chill" : "balanced") : movement
                guard let choice = policy.choose(clips: clips[id] ?? [], profile: profile, memory: memory,
                        time: now, surfaces: surfaces, peers: peers, perchBias: exploration == "adventurous" ? 1.4 : 0.45),
                      !choice.sequence.isEmpty else { continue }
                duration = choice.duration
                memory.history = choice.memory
                memory.remaining = choice.sequence
                if choice.family == "perch", let edge { anchors[id] = edge.key }
                if choice.family == "social", let greeting {
                    let peer = available[greeting.index - 1]
                    automatic[peer.id] = greeting.gesture
                    facesLeft[peer.id] = !greeting.right
                    facesLeft[id] = greeting.right
                    memories[peer.id]?.next = now + duration
                    nextSocial = now + greeting.cooldown
                }
            }
            let action = memory.remaining.removeFirst()
            memory.next = now + duration
            automatic[id] = action
            if action == "walk" || action == "run" || action == "jump" {
                let edge = anchors[id].flatMap { ledges[$0] }
                let target = GSPoint(x: Double(edge?.midX ?? 0), y: Double(edge?.minY ?? -1))
                let path = ghostshell_travel(GSPoint(x: point.x, y: point.y), size.width, size.height,
                    side, target, action == "jump" ? 2 : action == "run" ? 1 : 0, now, Bool.random())
                facesLeft[id] = path.toX < point.x
                paths[id] = path
                memory.next = now + path.seconds
            }
            memories[id] = memory
        }
    }

    private func shellPress(_ shell: Shell) -> some Gesture {
        LongPressGesture(minimumDuration: 0.45, maximumDistance: 7)
            .exclusively(before: TapGesture())
            .onEnded { result in
                guard drag == nil else { return }
                switch result {
                case .first: toggle(shell)
                case .second:
                    MobileGrowth.shared.earn(shell.id, "tap")
                    stage.talk(to: shell)
                }
            }
    }

    private func toggle(_ shell: Shell) {
        if stage.openTray != shell { MobileGrowth.shared.earn(shell.id, "tap") }
        stage.openTray = stage.openTray == shell ? nil : shell
    }
}

// The desktop landing ring expands at the feet, independently of the actor's pose.
private struct ArrivalHalo: View {
    let shell: Shell
    @State private var scale = 0.45
    @State private var opacity = 0.0
    @Environment(\.accessibilityReduceMotion) private var reduced
    var body: some View {
        let tint = shell.id == "milk_pastoral_hd" ? Color.pink : Color.mint
        GeometryReader { proxy in
            Ellipse().stroke(tint, lineWidth: 1.5).shadow(color: tint, radius: 5)
                .frame(width: proxy.size.width, height: proxy.size.height * 0.2)
                .scaleEffect(scale).opacity(opacity)
                .position(x: proxy.size.width / 2, y: proxy.size.height * 0.89)
        }.allowsHitTesting(false).accessibilityHidden(true)
        .task {
            guard !reduced else { return }
            withAnimation(.easeOut(duration: 0.19)) { opacity = 1; scale = 0.86 }
            try? await Task.sleep(nanoseconds: 190_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.63)) { opacity = 0; scale = 1.4 }
        }
    }
}

private struct ShellTray: View {
    private static let tileWidth: CGFloat = 48
    private static let spacing: CGFloat = 4
    private static let padding: CGFloat = 7
    private static let rowWidth = 4 * tileWidth + 3 * spacing
    static let width = rowWidth + 2 * padding

    @ObservedObject private var growth = MobileGrowth.shared
    @EnvironmentObject private var stage: Stage
    let shell: Shell
    var body: some View {
        VStack(spacing: Self.spacing) {
            if let p = growth.visible(shell.id) {
                LevelMeter(shell: shell, p: p, award: growth.award?.slug == shell.id ? growth.award : nil,
                           light: .indigo, unit: 3.2)
                    .frame(width: Self.rowWidth).padding(.vertical, p.ready ? 0 : 6)
            }
            HStack(spacing: Self.spacing) {
                tile(Page.shells.icon, "Dashboard", "dashboard") {
                    stage.openTray = nil
                    stage.page = .shells
                }
                tile("Talk", "Chat", "talk") { stage.talk(to: shell) }
                tile("Signature", "Cheer", "cheer") { MobileGrowth.shared.earn(shell.id, "play"); stage.play(shell, "cheer") }
                let asleep = stage.actions[shell.id] == "sleep"
                tile(asleep ? "Light" : "Snooze", asleep ? "Wake" : "Snooze", "sleep", selected: asleep) {
                    stage.play(shell, asleep ? "idle" : "sleep")
                }.disabled(!shell.actions.contains("sleep"))
            }
            HStack(spacing: Self.spacing) {
                let fixed = stage.pinned.contains(shell.id)
                tile("Pin", fixed ? "Unpin" : "Pin", "pin", selected: fixed) {
                    if fixed { stage.pinned.remove(shell.id) } else { stage.pinned.insert(shell.id) }
                }
                tile("Resize", "Resize", "size") {
                    let size = stage.sizes[shell.id] ?? 87
                    stage.sizes[shell.id] = size == 87 ? 108 : (size == 108 ? 62 : 87)
                }
                tile("Recall", "Recall", "recall", danger: true) { stage.recall(shell) }
            }
        }
        .padding(Self.padding).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 22))
        .shadow(color: .black.opacity(0.18), radius: 19, y: 8)
    }

    private func tile(_ icon: String, _ title: String, _ key: String, selected: Bool = false,
                      danger: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Glyph(icon, 24)
                .foregroundStyle(danger ? Color.red : (selected ? Color.indigo : Color.primary))
                .frame(width: Self.tileWidth, height: 46)
                .background(selected ? Color.indigo.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 13))
        }.accessibilityLabel(title).accessibilityIdentifier("tray." + key)
    }
}
