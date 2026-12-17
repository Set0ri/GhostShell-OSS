import SwiftUI
import ImageIO

struct StageLedges: PreferenceKey {
    static let defaultValue: [String: CGRect] = [:]
    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue(), uniquingKeysWith: { _, latest in latest })
    }
}

private struct Travel {
    let start, end: CGPoint
    let began, seconds: Double
    let height: CGFloat
    func point(_ now: Double) -> CGPoint {
        let t = CGFloat(min(1, max(0, (now - began) / seconds)))
        return CGPoint(x: start.x + (end.x - start.x) * t,
                       y: start.y + (end.y - start.y) * t - height * 4 * t * (1 - t))
    }
}

struct FloatingStage: View {
    @Binding var ledges: [String: CGRect]
    @Environment(\.scenePhase) private var phase
    @AppStorage("physical_behavior") private var movement = "character"
    @AppStorage("window_exploration") private var exploration = "balanced"
    @AppStorage("social_encounters") private var encounters = "natural"
    @State private var memories: [String: PhysicalBehavior.Memory] = [:]
    @State private var clips: [String: Set<String>] = [:]
    @State private var automatic: [String: String] = [:]
    @State private var paths: [String: Travel] = [:]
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
                    ShellActor(shell: shell, action: held && shell.url("dragged") != nil ? "dragged" : action)
                        .frame(width: side, height: side)
                        .shadow(color: .black.opacity(0.22), radius: held ? 12 : 4, y: held ? 10 : 3)
                        .scaleEffect(x: (manual ?? "idle") == "idle" && facesLeft[shell.id] == true && !held ? -1 : 1, y: 1)
                        .scaleEffect(held && !reduced ? 1.08 : 1)
                        .contentShape(Rectangle())
                        .gesture(shellPress(shell))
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
                                drag = nil
                                nearRecall = false
                            })
                        .position(held && nearRecall ? target : point)
                        .transition(.scale(scale: 0.55).combined(with: .opacity))
                }
                if drag != nil {
                    Image(systemName: "xmark").font(.headline.bold()).foregroundStyle(.white)
                        .frame(width: 60, height: 60)
                        .background(nearRecall ? Color.red : Color.black.opacity(0.68), in: Circle())
                        .scaleEffect(nearRecall ? 1.22 : 1)
                        .position(target).allowsHitTesting(false)
                }
                if let shell = stage.openTray, stage.deployed.contains(shell) {
                    let point = center(shell, box)
                    let up = point.y > 215
                    let y = up ? point.y - 129 : point.y + 129
                    ShellTray(shell: shell)
                        .position(x: min(box.width - 95, max(95, point.x)), y: min(max(68, y), max(68, box.height - 151)))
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
        guard let policy = PhysicalBehavior.shared, size.width > 0, size.height > 0 else { return }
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
                let pos = travel.point(now)
                locations[id] = CGPoint(x: pos.x / size.width, y: pos.y / size.height)
                if now < travel.began + travel.seconds { continue }
                paths[id] = nil
                automatic[id] = nil
            }
            guard var memory = memories[id] else {
                var initial = PhysicalBehavior.Memory()
                initial.next = now + Double.random(in: 3...7)
                memories[id] = initial
                if clips[id] == nil {
                    let roles = Set(policy.families.flatMap { $0.variants.flatMap { $0 } })
                    clips[id] = Set(roles.filter { role in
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
                    let floor = CGPoint(x: point.x, y: size.height - 85 - side / 2)
                    paths[id] = Travel(start: point, end: floor, began: now, seconds: 0.9, height: side * 0.4)
                    automatic[id] = "jump"
                    memory.next = now + 1.4
                    memories[id] = memory
                    continue
                }
                let edge = ledges.filter { _, r in
                    r.width >= side && r.minY > side * 1.6 && r.maxX <= size.width && r.minX >= 0 &&
                    r.minY < size.height - 105 && abs(r.midX - point.x) < side * 2.8
                }.randomElement()
                let peer = candidates.first { other in
                    other != shell && paths[other.id] == nil && anchors[other.id] == nil &&
                    automatic[other.id] == nil && memories[other.id] != nil &&
                    abs(center(other, size).x - point.x) < side * 2.5 &&
                    !(clips[other.id] ?? []).isDisjoint(with: ["wave", "cheer", "sit"])
                }
                var blocked: Set<String> = ["curious"]
                if edge == nil || now - changed < 4 || exploration == "edges" || !anchors.isEmpty { blocked.insert("perch") }
                if peer == nil || now < nextSocial || encounters == "off" { blocked.insert("social") }
                let profile = movement == "character" ? (["orbi_pink", "viper"].contains(id) ? "active" :
                    ["vesper", "cyra"].contains(id) ? "chill" : "balanced") : movement
                let rows = policy.choices(clips: clips[id] ?? [], profile: profile, memory: memory, time: now,
                                          blocked: blocked, bias: ["perch": exploration == "adventurous" ? 1.4 : 0.45])
                guard let choice = policy.choose(rows, roll: Double.random(in: 0..<1)),
                      let seq = choice.variants.randomElement() else { continue }
                let family = choice.family
                duration = Double.random(in: family.seconds[0]...family.seconds[1])
                memory.ready[family.id] = now + family.cooldown
                memory.remaining = seq
                memory.recent = Array(([seq] + memory.recent).prefix(3))
                if family.id == "perch", let edge { anchors[id] = edge.key }
                if family.id == "social", let peer {
                    automatic[peer.id] = ["wave", "cheer", "sit"].first { clips[peer.id]?.contains($0) == true }
                    facesLeft[peer.id] = center(peer, size).x > point.x
                    facesLeft[id] = !(facesLeft[peer.id] ?? false)
                    memories[peer.id]?.next = now + duration
                    nextSocial = now + (encounters == "frequent" ? 25 : 55)
                }
            }
            let action = memory.remaining.removeFirst()
            memory.next = now + duration
            automatic[id] = action
            if action == "walk" || action == "run" || action == "jump" {
                let jumping = action == "jump"
                let left = point.x > size.width * 0.65 || (point.x > size.width * 0.35 && Bool.random())
                var end = CGPoint(x: min(size.width - side / 2, max(side / 2, point.x + (left ? -1 : 1) * side * 1.2)), y: point.y)
                if let key = anchors[id], let edge = ledges[key] { end = CGPoint(x: edge.midX, y: edge.minY - side * 0.34) }
                let seconds = jumping ? 0.9 : (action == "run" ? 1.2 : 2.7)
                facesLeft[id] = end.x < point.x
                paths[id] = Travel(start: point, end: end, began: now, seconds: seconds, height: jumping ? side * 0.65 : 0)
                memory.next = now + seconds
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
                case .second: stage.talk(to: shell)
                }
            }
    }

    private func toggle(_ shell: Shell) {
        stage.openTray = stage.openTray == shell ? nil : shell
    }
}

private struct ShellTray: View {
    @EnvironmentObject private var stage: Stage
    let shell: Shell
    var body: some View {
        VStack(spacing: 4) {
            HStack(spacing: 4) {
                tile("Talk", "Chat", "talk") { stage.talk(to: shell) }
                tile("Signature", "Cheer", "cheer") { stage.play(shell, "cheer") }
                let asleep = stage.actions[shell.id] == "sleep"
                tile(asleep ? "Light" : "Snooze", asleep ? "Wake" : "Snooze", "sleep", selected: asleep) {
                    stage.play(shell, asleep ? "idle" : "sleep")
                }.disabled(!shell.actions.contains("sleep"))
            }
            HStack(spacing: 4) {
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
        .padding(7).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 22))
        .shadow(color: .black.opacity(0.18), radius: 19, y: 8)
    }

    private func tile(_ icon: String, _ title: String, _ key: String, selected: Bool = false,
                      danger: Bool = false, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Glyph(icon, 24)
                .foregroundStyle(danger ? Color.red : (selected ? Color.indigo : Color.primary))
                .frame(width: 48, height: 46)
                .background(selected ? Color.indigo.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 13))
        }.accessibilityLabel(title).accessibilityIdentifier("tray." + key)
    }
}
