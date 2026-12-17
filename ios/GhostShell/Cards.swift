import SwiftUI

struct ShellCard: View {
    let shell: Shell
    var large: Bool
    var tilt = CGSize.zero
    var reversed = false
    var inViewer = false
    var body: some View {
        GeometryReader { proxy in
            let width = proxy.size.width
            let height = proxy.size.height
            ZStack {
                Color.black
                Artwork(shell: shell, type: "art").scaledToFill()
                    .frame(width: width, height: height).scaleEffect(1.05)
                    .offset(x: -tilt.width * 4, y: -tilt.height * 6)
                LinearGradient(colors: [.clear, .black.opacity(0.09), .black.opacity(0.92)],
                               startPoint: .center, endPoint: .bottom)
                if reversed {
                    CardBack(shell: shell, tilt: tilt).frame(width: width, height: height)
                } else if large {
                    ShellActor(shell: shell).frame(width: width * 0.51, height: height * 0.33)
                        .offset(x: tilt.width * 7, y: -height * 0.03 + tilt.height * 8)
                } else {
                    Artwork(shell: shell).scaledToFit().frame(width: width * 0.45, height: height * 0.32)
                }
                VStack(spacing: large ? 8 : 4) {
                    if large {
                        HStack {
                            if !inViewer { Glyph("ShellPilot", 30) }
                            Spacer()
                            Text(shell.printInfo.rarity.uppercased()).tracking(2).font(.caption2.bold())
                                .padding(.horizontal, 12).padding(.vertical, 7)
                                .background(.black.opacity(0.37), in: Capsule())
                        }
                    }
                    Spacer()
                    Text(shell.name.uppercased()).tracking(large ? 3 : 1.8).font(.system(size: large ? 19 : 11, weight: .bold, design: .rounded))
                        .lineLimit(1).minimumScaleFactor(0.7)
                    if large {
                        Text(shell.printInfo.title).font(.subheadline.weight(.medium)).foregroundStyle(.white.opacity(0.82))
                    }
                }
                .foregroundStyle(.white).padding(.horizontal, large ? 20 : 8).padding(.vertical, large ? 24 : 17)
                .opacity(reversed ? 0 : 1)
                LinearGradient(colors: [.white.opacity(0.15), .clear, .clear],
                               startPoint: UnitPoint(x: 0.4 + tilt.width, y: 0), endPoint: .bottomTrailing)
                    .opacity(reversed ? 0 : 1)
            }
            .frame(width: width, height: height)
            .clipShape(RoundedRectangle(cornerRadius: large ? 24 : 15))
            .overlay(RoundedRectangle(cornerRadius: large ? 24 : 15).strokeBorder(.white.opacity(reversed ? 0 : 0.2)))
        }
    }
}

struct StyleButton: View {
    @EnvironmentObject var stage: Stage
    let slot: StyleSlot
    let select: Bool
    var body: some View {
        if let style = shellStyles[slot.current], slot.members.count > 1 {
            HStack(spacing: 0) {
                Button { stage.preview(slot, delta: 1, select: select) } label: {
                    Label(style.label, systemImage: style.symbol)
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .padding(.leading, 12).frame(minHeight: select ? 40 : 34)
                        .contentShape(Rectangle())
                }
                .accessibilityLabel("Style for " + style.name)
                .accessibilityValue(style.label)
                .accessibilityHint("Show next style")
                .accessibilityIdentifier("style." + slot.current)
                .accessibilityAdjustableAction { stage.preview(slot, delta: $0 == .increment ? 1 : -1, select: select) }
                Menu {
                    ForEach(slot.members.indices, id: \.self) { i in
                        if let option = shellStyles[slot.members[i]] {
                            Button { stage.preview(slot, delta: i - slot.index, select: select) } label: {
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
            stage.selected = shell
            stage.openTray = nil
            stage.expanded = true
        } label: {
            ShellCard(shell: shell, large: large).aspectRatio(0.67, contentMode: .fit)
        }
        .background(GeometryReader { proxy in
            Color.clear.preference(key: StageLedges.self, value: [shell.id: proxy.frame(in: .named("companionStage"))])
        })
        .accessibilityLabel("Open " + shell.name)
        .accessibilityIdentifier("card." + shell.id)
        .overlay(alignment: .top) {
            StyleButton(slot: slot, select: large).padding(.horizontal, 8).padding(.top, large ? 54 : 0)
        }
        .simultaneousGesture(DragGesture(minimumDistance: 22).onEnded { value in
            let dx = value.translation.width
            guard abs(dx) > 30, abs(dx) > abs(value.translation.height) * 1.4 else { return }
            stage.preview(slot, delta: dx < 0 ? 1 : -1, select: false)
        }, including: !large && slot.members.count > 1 ? .all : .subviews)
    }
}

struct CardViewer: View {
    @EnvironmentObject var stage: Stage
    @Environment(\.accessibilityReduceMotion) var reduced
    @State private var tilt = CGSize.zero
    @State private var touch: Date?
    @State private var panning: Bool?
    @State private var offset: CGFloat = 0
    @State private var reversed = false
    @State private var showingDetails = false
    @AppStorage("cardBack") private var backDesign: CardBackDesign = .eclipse

    private func cardControl(_ name: String) -> some View {
        Image(systemName: name)
            .font(.body.weight(.medium)).frame(width: 38, height: 38)
            .background(.black.opacity(0.52), in: Circle())
            .frame(width: 48, height: 48).contentShape(Circle())
    }

    private var reverseDescription: String {
        let print = stage.selected.printInfo
        let number = print.number.map { "Number \($0)" }
        return [number, print.story ?? stage.selected.role]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ". ")
    }

    private func turnCard() {
        withAnimation(reduced ? nil : .easeInOut(duration: 0.2)) { reversed.toggle() }
    }

    private func pageButton(_ delta: Int) -> some View {
        Button { step(delta) } label: {
            Image(systemName: delta < 0 ? "chevron.left" : "chevron.right")
                .frame(width: 46, height: 46).contentShape(Rectangle())
        }
        .accessibilityLabel(delta < 0 ? "Previous card" : "Next card")
    }

    private func step(_ delta: Int) {
        let roster = stage.collection
        let index = roster.firstIndex(of: stage.selected) ?? 0
        stage.selected = roster[(index + delta + roster.count) % roster.count]
    }
    private func swipe(_ width: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .global)
            .onChanged { value in
                if touch == nil { touch = value.time }
                if panning == nil && hypot(value.translation.width, value.translation.height) > 6 {
                    panning = !reduced && value.time.timeIntervalSince(touch ?? value.time) >= 0.28
                }
                if panning == true {
                    tilt = CGSize(width: max(-1, min(1, value.translation.width / 86)),
                                  height: max(-1, min(1, value.translation.height / 100)))
                } else if !reduced {
                    offset = min(width, max(-width, value.translation.width))
                }
            }
            .onEnded { value in
                let dx = value.translation.width
                if panning == nil && value.time.timeIntervalSince(touch ?? value.time) < 0.28 {
                    turnCard()
                }
                let flick = abs(value.predictedEndTranslation.width) > width * 0.33
                let swipe = panning != true && abs(dx) > abs(value.translation.height) && (abs(dx) > width * 0.20 || flick)
                withAnimation(reduced ? nil : .spring(response: 0.34, dampingFraction: 0.88)) {
                    if swipe { step(dx < 0 ? 1 : -1) }
                    offset = 0
                    tilt = .zero
                }
                touch = nil
                panning = nil
            }
    }
    var body: some View {
        ZStack {
            Color.black.overlay {
                Artwork(shell: stage.selected, type: "art").scaledToFill().blur(radius: 55).opacity(0.54)
            }.clipped().ignoresSafeArea().allowsHitTesting(false)
            VStack(spacing: 10) {
                HStack {
                    if let slot = stage.slots().first(where: { $0.current == stage.selected.id }),
                       slot.members.count > 1, let family = shellStyles[slot.current]?.name {
                        Text(family).font(.title2.bold()).lineLimit(1)
                        StyleButton(slot: slot, select: true)
                    } else {
                        Text(stage.selected.name).font(.title2.bold()).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    Spacer()
                    Button { stage.expanded = false } label: {
                        Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44)
                            .background(.white.opacity(0.16), in: Circle())
                    }.accessibilityLabel("Close card").accessibilityIdentifier("closeCard")
                }.padding(.horizontal, 22)
                GeometryReader { proxy in
                    let width = proxy.size.width
                    let roster = stage.collection
                    let current = roster.firstIndex(of: stage.selected) ?? 0
                    ZStack {
                        ForEach(roster) { shell in
                            let raw = (roster.firstIndex(of: shell) ?? 0) - current
                            let delta = raw > 1 ? raw - roster.count : (raw < -1 ? raw + roster.count : raw)
                            if abs(delta) <= 1 {
                                let angle = delta == 0 ? tilt : .zero
                                ShellCard(shell: shell, large: true, tilt: angle,
                                          reversed: delta == 0 && reversed, inViewer: true)
                                    .aspectRatio(0.67, contentMode: .fit).padding(.horizontal, 25)
                                    .rotation3DEffect(.degrees(Double(angle.width) * 8), axis: (0, 1, 0))
                                    .rotation3DEffect(.degrees(-Double(angle.height) * 8), axis: (1, 0, 0))
                                    .frame(width: width, height: proxy.size.height)
                                    .offset(x: width * CGFloat(delta) + offset)
                                    .accessibilityHidden(delta != 0)
                            }
                        }
                    }
                    .frame(width: width, height: proxy.size.height)
                    .clipped().contentShape(Rectangle())
                    .gesture(swipe(width))
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel(stage.selected.name)
                    .accessibilityValue(reversed ? reverseDescription : stage.selected.printInfo.title)
                    .accessibilityAction { turnCard() }
                    .accessibilityIdentifier("cards")
                    .accessibilityAdjustableAction { step($0 == .increment ? 1 : -1) }
                }
                .overlay {
                    Color.clear.aspectRatio(0.67, contentMode: .fit).allowsHitTesting(false)
                        .overlay(alignment: .bottomTrailing) {
                            if reversed {
                                Button { showingDetails = true } label: {
                                    Image(systemName: "info.circle").font(.title3).foregroundStyle(backDesign.ink.opacity(0.78))
                                        .frame(width: 48, height: 48).contentShape(Circle())
                                }
                                .accessibilityLabel("About this card")
                                .padding(10).opacity(offset == 0 ? 1 : 0)
                            }
                        }
                        .overlay(alignment: reversed ? .topTrailing : .topLeading) {
                            HStack(spacing: 0) {
                                if reversed {
                                    Menu {
                                        Picker("Card back", selection: $backDesign) {
                                            ForEach(CardBackDesign.allCases, id: \.self) { design in
                                                Label(design.rawValue, systemImage: design.symbol).tag(design)
                                            }
                                        }
                                    } label: {
                                        cardControl("rectangle.stack")
                                    }
                                    .accessibilityLabel("Choose card back")
                                    .accessibilityValue(backDesign.rawValue)
                                }
                                Button(action: turnCard) {
                                    cardControl("arrow.triangle.2.circlepath")
                                }.accessibilityLabel(reversed ? "Show front" : "Flip card")
                            }
                            .padding(10).opacity(offset == 0 ? 1 : 0)
                        }
                        .padding(.horizontal, 25)
                }
                let roster = stage.collection
                if roster.count > 1 {
                    HStack(spacing: 12) {
                        pageButton(-1)
                        Text("\((roster.firstIndex(of: stage.selected) ?? 0) + 1)  /  \(roster.count)")
                            .font(.subheadline.weight(.semibold)).monospacedDigit()
                        pageButton(1)
                    }
                }
                DeployButton(onCard: true).padding(.bottom, 14)
            }
        }
        .foregroundStyle(.white)
        .sheet(isPresented: $showingDetails) {
            let info = stage.selected.printInfo
            VStack(spacing: 16) {
                Text(info.title).font(.system(.title, design: .serif))
                Text(info.story ?? stage.selected.role).multilineTextAlignment(.center)
                let traits = [info.affinity, info.nature, info.peak].compactMap { $0 }
                if !traits.isEmpty {
                    Text(traits.joined(separator: " · ")).font(.subheadline).foregroundStyle(.secondary)
                }
            }
            .foregroundStyle(.primary).padding(28)
            .presentationDetents([.medium, .large])
        }
        .onChange(of: stage.selected.id) { _ in reversed = false }
        .accessibilityAction(.escape) { stage.expanded = false }
    }
}
