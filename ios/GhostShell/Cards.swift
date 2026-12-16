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
    @GestureState private var tilt = CGSize.zero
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
                TabView(selection: $stage.selected) {
                    ForEach(Shell.catalog) { shell in
                        ShellCard(shell: shell, large: true, tilt: tilt)
                            .aspectRatio(0.67, contentMode: .fit).padding(.horizontal, 25)
                            .rotation3DEffect(.degrees(Double(tilt.width) * 8), axis: (0, 1, 0))
                            .rotation3DEffect(.degrees(-Double(tilt.height) * 8), axis: (1, 0, 0))
                            .animation(reduced ? nil : .spring(response: 0.26, dampingFraction: 0.76), value: tilt)
                            .simultaneousGesture(LongPressGesture(minimumDuration: 0.27)
                                .sequenced(before: DragGesture(minimumDistance: 0))
                                .updating($tilt) { gesture, state, _ in
                                    if !reduced, case .second(true, let drag?) = gesture {
                                        state = CGSize(width: max(-1, min(1, drag.translation.width / 86)),
                                                       height: max(-1, min(1, drag.translation.height / 100)))
                                    }
                                })
                            .tag(shell)
                    }
                }
                .tabViewStyle(.page(indexDisplayMode: .never))
                .accessibilityIdentifier("cards")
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
