import SwiftUI

extension Shell {
    var cardName: String {
        [" · ", " (", " [", " — ", " – "].reduce(name) { value, marker in
            value.components(separatedBy: marker).first ?? value
        }
    }
}

private enum CharacterZoomKey: EnvironmentKey {
    static let defaultValue: CGFloat = 0
}

extension EnvironmentValues {
    var characterZoom: CGFloat {
        get { self[CharacterZoomKey.self] }
        set { self[CharacterZoomKey.self] = newValue }
    }
}

// Keep the live gesture separate from the settled level so cancellation
// restores the previous framing and never commits a partial swipe.
struct CharacterZoom<Swipe: Gesture>: ViewModifier {
    @Binding var level: CGFloat
    let enabled: Bool
    let swipe: Swipe
    @GestureState private var pinch: CGFloat = 1

    private func amount(_ factor: CGFloat) -> CGFloat {
        min(1, max(0, level + log2(max(0.01, factor))))
    }

    func body(content: Content) -> some View {
        let magnify = MagnificationGesture()
            .updating($pinch) { factor, value, _ in value = factor }
            .onEnded { factor in if enabled { level = amount(factor) } }
        content.environment(\.characterZoom, enabled ? amount(pinch) : 0)
            .simultaneousGesture(magnify.exclusively(before: swipe))
    }
}

struct CharacterZoomButton: View {
    @Environment(\.accessibilityReduceMotion) private var reduced
    @Binding var level: CGFloat
    var onCard = false
    var body: some View {
        Button {
            withAnimation(reduced ? nil : .easeInOut(duration: 0.26)) { level = level > 0 ? 0 : 1 }
        } label: {
            Image(systemName: level > 0 ? "minus.magnifyingglass" : "plus.magnifyingglass")
                .font(.system(size: 18, weight: .semibold)).frame(width: 44, height: 44)
                .background {
                    if onCard { Circle().fill(.white.opacity(level > 0 ? 0.21 : 0.09)) }
                    else { Circle().fill(.regularMaterial) }
                }
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(level > 0 ? "Reset character zoom" : "Zoom in on character")
        .accessibilityIdentifier("characterZoom")
    }
}

struct ShellCard: View {
    @Environment(\.characterZoom) private var zoom
    @ObservedObject private var growth = MobileGrowth.shared
    let shell: Shell
    var large: Bool
    var expanded = false
    var tilt = CGSize.zero

    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height
            let info = shell.printInfo
            let rank = expanded ? info.rarity : (growth.visible(shell.id)?.age.rarity ?? info.rarity)
            let floor = height * CGFloat(info.floor ?? 54) / 100
            let base = width * (large ? 0.195 : 0.32)
            let safe = min(width * 0.9, base * 3.5, (floor - width * 0.11) / 0.92)
            let actor = base + max(0, safe - base) * zoom
            ZStack(alignment: .bottom) {
                Color.black
                Artwork(shell: shell, type: "art").scaledToFill()
                    .frame(width: width, height: height)
                    .scaleEffect(1 + 0.05 * hypot(tilt.width, tilt.height))
                    .offset(x: -tilt.width * 4, y: -tilt.height * 6)
                LinearGradient(colors: [.clear, .black.opacity(0.78)], startPoint: UnitPoint(x: 0.5, y: 0.6), endPoint: .bottom)
                PrintPortrait(shell: shell).frame(width: actor, height: actor)
                    .position(x: width * 0.5 + tilt.width * 6, y: floor - actor * 0.42 + tilt.height * 6)
                VStack(spacing: width * 0.013) {
                    Text(rank.uppercased()).tracking(width * 0.005)
                        .font(.system(size: max(7, width * 0.031), weight: .semibold))
                        .foregroundStyle(.white.opacity(0.88))
                    Text(shell.cardName).font(.system(size: width * 0.1, design: .serif))
                        .lineLimit(1).minimumScaleFactor(0.55)
                }
                .foregroundStyle(.white).padding(.horizontal, width * 0.08).padding(.bottom, width * 0.06)
            }
            .frame(width: width, height: height)
            .overlay(alignment: .topTrailing) {
                ZStack(alignment: .topTrailing) {
                    RadialGradient(colors: [.black.opacity(0.62), .black.opacity(0.42), .clear],
                                   center: UnitPoint(x: 0.82, y: 0.13), startRadius: 0, endRadius: width * 0.36)
                        .frame(width: width * 0.46, height: width * 0.46)
                    Text(String(format: "#%03d", shell.cardNumber))
                        .font(.system(size: max(9, width * 0.032), weight: .medium, design: .monospaced))
                        .tracking(width * 0.003)
                    .foregroundStyle(Color(red: 1, green: 0.985, blue: 0.95))
                    .shadow(color: .black.opacity(0.8), radius: 2, y: 1)
                    .padding(.trailing, width * 0.062).padding(.top, width * 0.055)
                }.allowsHitTesting(false).accessibilityHidden(true)
            }
            .clipShape(RoundedRectangle(cornerRadius: width * 0.055))
            .overlay(RoundedRectangle(cornerRadius: width * 0.055).strokeBorder(.white.opacity(0.15)))
        }
    }
}

struct StyleButton: View {
    @EnvironmentObject var stage: Stage
    let slot: StyleSlot
    let select: Bool
    var inspect: ((Shell) -> Void)? = nil

    private func choose(_ delta: Int) {
        if let inspect { inspect(Shell.find(slot.step(delta))) }
        else { stage.preview(slot, delta: delta, select: select) }
    }

    var body: some View {
        if let style = shellStyles[slot.current], slot.members.count > 1 {
            HStack(spacing: 0) {
                Button { choose(1) } label: {
                    Label(style.label, systemImage: style.symbol)
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .padding(.leading, 12).frame(minHeight: select ? 40 : 34)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("Style for " + style.name)
                .accessibilityValue(style.label)
                .accessibilityHint("Show next style")
                .accessibilityIdentifier("style." + slot.current)
                .accessibilityAdjustableAction { choose($0 == .increment ? 1 : -1) }
                Menu {
                    ForEach(slot.members.indices, id: \.self) { i in
                        if let option = shellStyles[slot.members[i]] {
                            Button { choose(i - slot.index) } label: {
                                Label(option.label, systemImage: i == slot.index ? "checkmark" : option.symbol)
                            }
                        }
                    }
                } label: {
                    Image(systemName: "chevron.down").frame(width: select ? 42 : 34, height: select ? 40 : 34)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("Choose " + style.name + " style")
            }
            .font(select ? .subheadline.weight(.semibold) : .caption.weight(.semibold)).foregroundStyle(.white)
            .background(.black.opacity(0.68), in: Capsule())
            .frame(minHeight: 48)
        }
    }
}

struct CardButton: View {
    @EnvironmentObject var stage: Stage
    let slot: StyleSlot
    var shell: Shell { Shell.find(slot.current) }
    let large: Bool
    var body: some View {
        Button {
            stage.inspect(shell)
        } label: {
            ShellCard(shell: shell, large: large).aspectRatio(2.0 / 3.0, contentMode: .fit)
        }
        .background(GeometryReader { proxy in
            Color.clear.preference(key: StageLedges.self, value: [shell.id: proxy.frame(in: .named("companionStage"))])
        })
        .accessibilityLabel("Open " + shell.name)
        .accessibilityIdentifier("card." + shell.id)
        .overlay(alignment: .top) {
            StyleButton(slot: slot, select: large).padding(.horizontal, 8).padding(.top, large ? 54 : 18)
        }
        .simultaneousGesture(DragGesture(minimumDistance: 22).onEnded { value in
            let dx = value.translation.width
            guard abs(dx) > 30, abs(dx) > abs(value.translation.height) * 1.4 else { return }
            stage.preview(slot, delta: dx < 0 ? 1 : -1, select: false)
        }, including: !large && slot.members.count > 1 ? .all : .subviews)
    }
}

private enum CardFace: String, CaseIterable {
    case front = "Front", details = "Details", back = "Back"
    var next: Self { self == .front ? .details : self == .details ? .back : .front }
    var symbol: String { self == .front ? "photo" : self == .details ? "info.circle" : "rectangle.portrait.fill" }
}

struct CardViewer: View {
    @ObservedObject private var growth = MobileGrowth.shared
    @EnvironmentObject private var stage: Stage
    @Environment(\.accessibilityReduceMotion) private var reduced
    @AppStorage("cardBack") private var design: CardBackDesign = .eclipse
    @AppStorage("catchLight") private var catchLight = true
    @State private var shell: Shell
    @State private var face = CardFace.front
    @State private var zoom: CGFloat = 0
    @State private var shown = CardFace.front
    @State private var angle = 0.0
    @State private var tilt = CGSize.zero
    @State private var offset: CGFloat = 0
    @State private var panning: Bool?

    init(shell: Shell) { _shell = State(initialValue: shell) }

    private var roster: [Shell] {
        guard shell.isLocal else { return [shell] }
        return stage.collection.map { StyleSlot.key($0.id) == StyleSlot.key(shell.id) ? shell : $0 }
    }

    private func step(_ delta: Int) {
        let choices = roster
        guard choices.count > 1, let i = choices.firstIndex(of: shell) else { return }
        shell = choices[(i + delta + choices.count) % choices.count]
    }

    private func swipe(_ width: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 8, coordinateSpace: .global)
            .onChanged { value in
                if panning == nil {
                    panning = !reduced && abs(value.translation.height) > abs(value.translation.width)
                }
                if panning == true {
                    tilt = CGSize(width: max(-1, min(1, value.translation.width / 86)),
                                  height: max(-1, min(1, value.translation.height / 100)))
                } else if !reduced && shell.isLocal {
                    offset = min(width, max(-width, value.translation.width))
                }
            }
            .onEnded { value in
                let dx = value.translation.width
                let flick = abs(value.predictedEndTranslation.width) > width * 0.33
                if panning != true && abs(dx) > abs(value.translation.height) && (abs(dx) > width * 0.2 || flick) {
                    step(dx < 0 ? 1 : -1)
                }
                withAnimation(reduced ? nil : .spring(response: 0.34, dampingFraction: 0.88)) {
                    offset = 0
                    tilt = .zero
                }
                panning = nil
            }
    }

    @MainActor private func turn() async {
        let destination = face
        if reduced { shown = destination; angle = 0; return }
        if destination != shown {
            let sign = destination == shown.next ? 1.0 : -1.0
            withAnimation(.easeIn(duration: 0.14)) { angle = 90 * sign }
            do { try await Task.sleep(nanoseconds: 140_000_000) } catch { return }
            guard !Task.isCancelled else { return }
            shown = destination
            angle = -90 * sign
            await Task.yield()
        }
        guard !Task.isCancelled else { return }
        withAnimation(.easeOut(duration: 0.22)) { angle = 0 }
    }

    @ViewBuilder private var surface: some View {
        switch shown {
        case .front:
            ShellCard(shell: shell, large: true, expanded: true, tilt: tilt)
                .contentShape(Rectangle()).onTapGesture { face = face.next }
                .accessibilityElement(children: .ignore).accessibilityLabel(shell.name)
                .accessibilityValue("\(shell.printInfo.title), number \(shell.cardNumber)").accessibilityHint("Show details")
                .accessibilityAction { face = .details }
                .overlay(alignment: .top) {
                    if let progress = growth.visible(shell.id), !progress.hatched {
                        Button { growth.hatch(shell.id) } label: {
                            HStack(spacing: 6) {
                                HatchIcon(id: shell.id).frame(width: 33, height: 33)
                                Text("Hatch " + shell.name).font(.subheadline.weight(.semibold))
                            }
                            .padding(.leading, 10).padding(.trailing, 17).frame(minHeight: 48)
                            .background(Color.black.opacity(0.72), in: Capsule()).foregroundStyle(.white)
                        }.padding(.top, 18)
                    }
                }
        case .details:
            Panorama(shell: shell) { face = face.next }
        case .back:
            CardBack(shell: shell, tilt: tilt)
                .contentShape(Rectangle()).onTapGesture { face = face.next }
                .accessibilityElement(children: .ignore).accessibilityLabel(shell.name + " card back")
                .accessibilityValue(design.rawValue)
                .accessibilityHint("Show front").accessibilityAction { face = .front }
        }
    }

    private var printArea: some View {
        GeometryReader { proxy in
            let width = min(460, proxy.size.width - 20, proxy.size.height * 2 / 3)
            surface.id(shell.id)
                .frame(width: width, height: width * 1.5)
                .clipShape(RoundedRectangle(cornerRadius: width * 0.055))
                .rotation3DEffect(.degrees(angle + Double(tilt.width) * 8), axis: (0, 1, 0))
                .rotation3DEffect(.degrees(-Double(tilt.height) * 8), axis: (1, 0, 0))
                .offset(x: offset)
                .modifier(CharacterZoom(level: $zoom, enabled: face != .back, swipe: swipe(width)))
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .accessibilityIdentifier("cards")
                .accessibilityAdjustableAction { direction in
                    guard shell.isLocal else { return }
                    step(direction == .increment ? 1 : -1)
                }
        }
        .task(id: face) { await turn() }
        .onChange(of: shell.id) { _ in zoom = 0 }
    }

    private var header: some View {
        HStack(spacing: 8) {
            if let slot = stage.slots().first(where: { $0.members.contains(shell.id) }), slot.members.count > 1 {
                StyleButton(slot: StyleSlot(id: slot.id, members: slot.members, current: shell.id),
                            select: true, inspect: { shell = $0 })
            } else {
                Text(shell.name).font(.title3.bold()).lineLimit(1).minimumScaleFactor(0.65)
            }
            Spacer()
            if shell.isLocal && shell != stage.selected {
                Button("Select") { stage.selected = shell; stage.expanded = false }
                    .font(.headline).frame(minHeight: 44)
            }
            Button { stage.expanded = false } label: {
                Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44)
                    .background(.white.opacity(0.16), in: Circle())
            }.accessibilityLabel("Close card").accessibilityIdentifier("closeCard")
        }.padding(.horizontal, 16)
    }

    private var controls: some View {
        HStack(spacing: 5) {
            CharacterZoomButton(level: $zoom, onCard: true)
                .opacity(face == .back ? 0 : 1)
                .allowsHitTesting(face != .back).accessibilityHidden(face == .back)
            HStack(spacing: 0) {
                ForEach(CardFace.allCases, id: \.self) { item in
                    let icon = Image(systemName: item.symbol).frame(width: 44, height: 44)
                        .background(.white.opacity(face == item ? 0.16 : 0), in: Capsule())
                        .contentShape(Rectangle())
                    if item == .back && face == .back {
                        Menu {
                            Picker("Card back", selection: $design) {
                                ForEach(CardBackDesign.allCases, id: \.self) { back in
                                    Label(back.rawValue, systemImage: back.symbol).tag(back)
                                }
                            }
                            Toggle("Catch the light", isOn: $catchLight)
                        } label: { icon }
                        .accessibilityLabel("Choose card back").accessibilityValue(design.rawValue)
                        .accessibilityAddTraits(.isSelected)
                    } else {
                        Button { face = item } label: { icon }
                            .accessibilityLabel(item.rawValue)
                            .accessibilityAddTraits(face == item ? .isSelected : [])
                    }
                }
            }.padding(3).background(.white.opacity(0.09), in: Capsule())
            if shell.isLocal {
                DeployButton(cardShell: shell)
            } else if let entry = shell.entry {
                Link("Open in ShellDex ↗", destination: entry.page)
                    .font(.headline).lineLimit(1).minimumScaleFactor(0.65).frame(minHeight: 48)
            }
        }
        .padding(5).background(.black.opacity(0.28), in: Capsule()).padding(.horizontal, 8)
    }

    var body: some View {
        GeometryReader { proxy in
            let landscape = proxy.size.width > proxy.size.height
            ZStack {
                Color.black.overlay {
                    Artwork(shell: shell, type: "art").scaledToFill().blur(radius: 55).opacity(0.46)
                }.clipped().ignoresSafeArea().allowsHitTesting(false)
                if landscape {
                    HStack(spacing: 0) {
                        printArea
                        VStack(spacing: 16) { header; controls }.frame(width: min(330, proxy.size.width * 0.48))
                    }
                } else {
                    VStack(spacing: 8) { header; printArea; controls }.padding(.vertical, 8)
                }
            }.frame(width: proxy.size.width, height: proxy.size.height)
        }
        .buttonStyle(.plain).foregroundStyle(.white).accessibilityAction(.escape) { stage.expanded = false }
    }
}
