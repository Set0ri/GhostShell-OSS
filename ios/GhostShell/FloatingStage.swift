import SwiftUI

struct FloatingStage: View {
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
                    let action = stage.actions[shell.id] ?? "idle"
                    if !held && !isFixed && stage.page == .shells {
                        Ellipse().fill(.black.opacity(0.16)).blur(radius: 5)
                            .frame(width: side * 0.55, height: 9)
                            .position(x: point.x, y: point.y + side * 0.38)
                            .allowsHitTesting(false)
                    }
                    ShellActor(shell: shell, action: held && shell.url("dragged") != nil ? "dragged" : action)
                        .frame(width: side, height: side)
                        .shadow(color: .black.opacity(0.22), radius: held ? 12 : 4, y: held ? 10 : 3)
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
            .animation(reduced ? nil : .spring(response: 0.34, dampingFraction: 0.8), value: stage.deployed)
            .animation(reduced ? nil : .spring(response: 0.25, dampingFraction: 0.8), value: stage.openTray)
        }
        .onChange(of: stage.deployed) { shells in
            locations = locations.filter { key, _ in shells.contains { $0.id == key } }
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
