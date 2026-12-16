import SwiftUI

struct ShellCard: View {
    let shell: Shell
    var large: Bool
    var tilt = CGSize.zero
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
                if large {
                    ShellActor(shell: shell).frame(width: width * 0.51, height: height * 0.33)
                        .offset(x: tilt.width * 7, y: -height * 0.03 + tilt.height * 8)
                } else {
                    Artwork(shell: shell).scaledToFit().frame(width: width * 0.45, height: height * 0.32)
                }
                VStack(spacing: large ? 8 : 4) {
                    if large {
                        HStack {
                            Glyph("ShellPilot", 30)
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
                LinearGradient(colors: [.white.opacity(0.15), .clear, .clear],
                               startPoint: UnitPoint(x: 0.4 + tilt.width, y: 0), endPoint: .bottomTrailing)
            }
            .frame(width: width, height: height)
            .clipShape(RoundedRectangle(cornerRadius: large ? 24 : 15))
            .overlay(RoundedRectangle(cornerRadius: large ? 24 : 15).strokeBorder(.white.opacity(0.2)))
        }
    }
}

struct CardButton: View {
    @EnvironmentObject var stage: Stage
    let shell: Shell
    let large: Bool
    var body: some View {
        Button {
            stage.selected = shell
            stage.openTray = nil
            stage.expanded = true
        } label: {
            ShellCard(shell: shell, large: large).aspectRatio(0.67, contentMode: .fit)
        }
        .accessibilityLabel("Open " + shell.name)
        .accessibilityIdentifier("card." + shell.id)
    }
}

struct CardViewer: View {
    @EnvironmentObject var stage: Stage
    @Environment(\.accessibilityReduceMotion) var reduced
    @State private var tilt = CGSize.zero
    @State private var touch: Date?
    @State private var panning: Bool?
    @State private var offset: CGFloat = 0

    private func step(_ delta: Int) {
        let roster = Shell.catalog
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
                    Text("Shelldex").font(.headline)
                    Spacer()
                    Button { stage.expanded = false } label: {
                        Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44)
                            .background(.white.opacity(0.16), in: Circle())
                    }.accessibilityLabel("Close card").accessibilityIdentifier("closeCard")
                }.padding(.horizontal, 22)
                GeometryReader { proxy in
                    let width = proxy.size.width
                    let current = Shell.catalog.firstIndex(of: stage.selected) ?? 0
                    ZStack {
                        ForEach(Shell.catalog) { shell in
                            let raw = (Shell.catalog.firstIndex(of: shell) ?? 0) - current
                            let delta = raw > 1 ? raw - Shell.catalog.count : (raw < -1 ? raw + Shell.catalog.count : raw)
                            if abs(delta) <= 1 {
                                let angle = delta == 0 ? tilt : .zero
                                ShellCard(shell: shell, large: true, tilt: angle)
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
                    .accessibilityIdentifier("cards")
                    .accessibilityAdjustableAction { step($0 == .increment ? 1 : -1) }
                }
                Text(stage.selected.printInfo.story ?? stage.selected.role)
                    .font(.subheadline).multilineTextAlignment(.center).padding(.horizontal, 32)
                    .frame(minHeight: 42)
                Button {
                    stage.swarm = false
                    if stage.deployed.contains(stage.selected) { stage.recall(stage.selected); stage.expanded = false }
                    else { stage.deploy() }
                } label: {
                    Label(stage.deployed.contains(stage.selected) ? "Recall" : "Deploy",
                          image: stage.deployed.contains(stage.selected) ? "Recall" : "Deploy")
                        .font(.headline).padding(.horizontal, 25).frame(height: 50)
                        .foregroundStyle(.black).background(.white, in: RoundedRectangle(cornerRadius: 16))
                }.padding(.bottom, 14)
            }
        }
        .foregroundStyle(.white)
        .accessibilityAction(.escape) { stage.expanded = false }
    }
}
