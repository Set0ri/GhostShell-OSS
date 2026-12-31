import SwiftUI
import ActivityKit
import AVKit

extension Color {
    static let violet = Color(red: 0.31, green: 0.27, blue: 0.94)
    static let cobalt = Color(red: 0.11, green: 0.31, blue: 0.82)
    static let canvas = Color(uiColor: UIColor { trait in
        trait.userInterfaceStyle == .dark
            ? UIColor(red: 0.075, green: 0.094, blue: 0.15, alpha: 1)
            : UIColor(red: 0.93, green: 0.95, blue: 0.99, alpha: 1)
    })
    static let paper = Color(uiColor: .secondarySystemGroupedBackground)
}
struct Touch: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduced
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .contentShape(Rectangle())
            .scaleEffect(configuration.isPressed && !reduced ? 0.93 : 1)
            .opacity(configuration.isPressed ? 0.76 : 1)
            .animation(reduced ? nil : .spring(response: 0.27, dampingFraction: 0.68), value: configuration.isPressed)
    }
}
struct CompanionView: View {
    @StateObject private var stage = Stage()
    @ObservedObject private var growth = MobileGrowth.shared
    @State private var ledges: [String: CGRect] = [:]
    @Environment(\.scenePhase) private var phase
    @RuntimeSetting("nightMode") private var dark = false
    @Environment(\.accessibilityReduceMotion) private var reduced
    var body: some View {
        ZStack {
            Color.canvas.ignoresSafeArea()
            Group {
                switch stage.page {
                case .shells: ShellCollection()
                case .lab: MotionLab()
                case .chat: Conversation().id(stage.selected.id)
                case .settings: Preferences()
                }
            }
            .frame(maxWidth: 680, maxHeight: .infinity)
            .safeAreaInset(edge: .bottom, spacing: 0) { NavigationDock() }
            if stage.expanded { CardViewer(shell: stage.inspection ?? stage.selected).transition(.opacity) }
            if !stage.expanded { FloatingStage(ledges: $ledges) }
        }
        .coordinateSpace(name: "companionStage")
        .overlay(alignment: .top) {
            if let award = growth.award {
                AwardPill(award: award).id(award.id).padding(.top, 54).allowsHitTesting(false)
            }
        }
        .fullScreenCover(item: $growth.reveal) { reveal in GrowthScene(reveal: reveal) }
        .task(id: growth.reveal?.id) {
            guard let rules = growth.rules else { return }
            for id in rules.shells.keys {
                if let form = growth.current(id)?.age.form { HomeStore.sharePortrait(id, form: form) }
            }
        }
        .onPreferenceChange(StageLedges.self) { ledges = $0 }
        .animation(reduced ? nil : .easeInOut(duration: 0.23), value: stage.expanded)
        .sheet(item: $stage.sceneShell) { shell in
            CompanionPlayer(shell: shell)
        }
        .environmentObject(stage)
        .buttonStyle(Touch())
        .tint(.violet)
        .preferredColorScheme(dark ? .dark : .light)
        .onAppear { stage.reconnect() }
        .onReceive(NotificationCenter.default.publisher(for: .shellRecallRequested)) { _ in
            stage.recallFromSystem()
        }
        .onChange(of: phase) { value in
            if value == .active { stage.reconnect() }
        }
        .onOpenURL { url in
            guard url.scheme == "ghostshell" else { return }
            stage.sceneShell = nil
            stage.reconnect()
            if url.host == "chat" {
                let target = Shell.catalog.first { $0.id == url.lastPathComponent }
                stage.talk(to: target ?? stage.deployed.first ?? stage.selected)
            } else if url.host == "recall" {
                stage.openTray = nil
                stage.replace(with: [])
            } else if url.host == "stage" {
                stage.page = .shells
                stage.expanded = false
                if let shell = Shell.catalog.first(where: { $0.id == url.lastPathComponent }) {
                    stage.selected = shell
                    if stage.deployed.contains(shell) { stage.openTray = shell }
                }
            }
        }
    }
}

struct NavigationDock: View {
    @EnvironmentObject private var stage: Stage
    @Environment(\.accessibilityReduceMotion) private var reduced
    var body: some View {
        HStack(spacing: 0) {
            ForEach(Page.allCases, id: \.self) { page in
                let current = stage.page == page
                Button {
                    stage.openTray = nil
                    stage.page = page
                } label: {
                    VStack(spacing: 3) {
                        Glyph(page.icon, page == .shells ? 27 : 23)
                            .rotationEffect(.degrees(page == .settings && current && !reduced ? 90 : 0))
                            .scaleEffect(current && !reduced ? 1.06 : 1)
                            .frame(width: 56, height: 32)
                            .background(current ? Color.violet.opacity(0.15) : .clear, in: RoundedRectangle(cornerRadius: 12))
                        Text(page.rawValue).font(.caption.weight(current ? .bold : .medium))
                    }
                    .foregroundStyle(current ? Color.indigo : Color.primary.opacity(0.70))
                    .frame(maxWidth: .infinity, minHeight: 55)
                    .animation(reduced ? nil : .spring(response: 0.35, dampingFraction: 0.7), value: current)
                }
                .accessibilityIdentifier("tab." + page.rawValue)
                .accessibilityAddTraits(current ? .isSelected : [])
            }
        }
        .padding(.horizontal, 10).padding(.vertical, 7)
        .background(Color.paper.opacity(0.85)).background(.regularMaterial)
        .overlay(alignment: .top) { Divider() }
    }
}

struct ShellCollection: View {
    @EnvironmentObject private var stage: Stage
    @Environment(\.accessibilityReduceMotion) private var reduced
    @RuntimeSetting("singleCard") private var single = false
    @State private var searching = false
    @State private var search = ""
    private var results: [StyleSlot] { stage.slots(search: search) }
    private var community: [ShellDexCatalog.Pack] { ShellDexCatalog.shared.search(search).filter { GrowthRules.bundled?.shells[$0.slug] == nil } }
    var body: some View {
        ScrollView(showsIndicators: false) {
            VStack(spacing: 0) {
                if stage.swarm {
                    SwarmBanner()
                } else {
                    Pedestal()
                }
                DeployButton().padding(.top, 12).accessibilityHidden(stage.expanded)
                dexHeading.padding(.top, 18)
                if searching {
                    TextField("Search companions", text: $search)
                        .padding(14).background(.background, in: RoundedRectangle(cornerRadius: 15))
                        .padding(.bottom, 12)
                }
                if single && !searching {
                    TabView(selection: $stage.selected) {
                        ForEach(stage.slots()) { slot in
                            CardButton(slot: slot, large: true).padding(.horizontal, 18).tag(Shell.find(slot.current))
                        }
                    }
                    .tabViewStyle(.page(indexDisplayMode: .never))
                    .frame(height: 432)
                } else if results.isEmpty {
                    if community.isEmpty {
                        Text("No matching shells").foregroundStyle(.secondary).padding(.vertical, 48)
                    }
                } else {
                    LazyVGrid(columns: [GridItem(.flexible(), spacing: 12), GridItem(.flexible())], spacing: 14) {
                        ForEach(results) { slot in CardButton(slot: slot, large: false) }
                    }
                }
                if searching {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        Link("Browse ShellDex on GitHub ↗", destination: ShellDexCatalog.repository)
                        ForEach(community, id: \.slug) { pack in
                            Button { stage.inspect(Shell(pack.slug, pack.name, pack.category ?? "ShellDex")) } label: {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(pack.name).font(.headline)
                                    Text("Community pack · " + (pack.category ?? "ShellDex")).font(.caption).foregroundStyle(.secondary)
                                }
                            }
                        }
                    }.padding(.vertical, 16)
                }
            }
            .padding(.horizontal, 15).padding(.top, 6).padding(.bottom, 20)
        }
        .coordinateSpace(name: "collection")
        .scrollDismissesKeyboard(.interactively)
        .animation(reduced ? nil : .easeInOut(duration: 0.28), value: stage.swarm)
    }
    private var dexHeading: some View {
        HStack(spacing: 8) {
            ZStack {
                Glyph("DeckBack", 24).opacity(0.48).rotationEffect(.degrees(single ? -17 : -9))
                Glyph("DeckFace", 24).rotationEffect(.degrees(single ? 10 : 5))
            }.foregroundStyle(Color.indigo)
            Text("Shelldex").font(.system(.title2, design: .rounded, weight: .bold)).accessibilityAddTraits(.isHeader)
            Spacer(minLength: 0)
            Button {
                searching.toggle()
                search = ""
            } label: {
                Image(systemName: searching ? "xmark" : "magnifyingglass").font(.headline)
                    .frame(width: 40, height: 44)
            }.accessibilityLabel(searching ? "Close search" : "Search Shelldex")
            HStack(spacing: 0) {
                ForEach([false, true], id: \.self) { value in
                    Button {
                        searching = false
                        search = ""
                        withAnimation(reduced ? nil : .spring(response: 0.35)) { single = value }
                    } label: {
                        Image(systemName: value ? "rectangle.portrait.fill" : "square.grid.2x2.fill")
                            .font(.system(size: 16, weight: .semibold))
                            .foregroundStyle(value == single ? Color.indigo : Color.secondary)
                            .frame(width: 44, height: 35)
                            .background(value == single ? Color.indigo.opacity(0.14) : .clear,
                                        in: RoundedRectangle(cornerRadius: 10))
                    }
                    .accessibilityLabel(value ? "Single card" : "Grid")
                    .accessibilityAddTraits(value == single ? .isSelected : [])
                }
            }
            .padding(3).background(Color.secondary.opacity(0.09), in: RoundedRectangle(cornerRadius: 13))
        }.padding(.bottom, 12)
    }
}

struct ModePicker: View {
    @EnvironmentObject private var stage: Stage
    var body: some View {
        HStack(spacing: 0) {
            ForEach([false, true], id: \.self) { swarm in
                Button { stage.swarm = swarm } label: {
                    HStack(spacing: 5) {
                        if swarm {
                            ZStack {
                                Glyph("Deploy", 13).offset(x: -5, y: -2).opacity(0.5)
                                Glyph("Deploy", 15).offset(x: 4, y: 1)
                            }.frame(width: 21)
                        } else { Glyph("Deploy", 18) }
                        Text(swarm ? "Swarm" : "Solo").font(.subheadline.bold())
                    }
                    .padding(.horizontal, 13).frame(height: 35)
                    .foregroundStyle(stage.swarm == swarm ? Color.indigo : Color.secondary)
                    .background(stage.swarm == swarm ? Color.indigo.opacity(0.14) : .clear, in: RoundedRectangle(cornerRadius: 10))
                }
                .accessibilityIdentifier(swarm ? "swarm" : "solo")
                .accessibilityAddTraits(stage.swarm == swarm ? .isSelected : [])
            }
        }
        .padding(4).background(.regularMaterial, in: RoundedRectangle(cornerRadius: 14))
        .shadow(color: .black.opacity(0.10), radius: 8, y: 3)
    }
}

private struct PedestalActorZoom: ViewModifier {
    @Environment(\.characterZoom) private var zoom
    let height: CGFloat
    func body(content: Content) -> some View {
        // Leave the mode picker and the pedestal clear of the enlarged actor.
        content.frame(width: 144, height: height)
            .scaleEffect(1 + zoom * (146 / height - 1), anchor: .bottom)
    }
}

struct Pedestal: View {
    @State private var zoom: CGFloat = 0
    private var departed: Bool { stage.deployed.contains(stage.selected) }
    @EnvironmentObject private var stage: Stage
    @Environment(\.accessibilityReduceMotion) private var reduced
    private func step(_ delta: Int) {
        let roster = stage.collection
        let index = roster.firstIndex(of: stage.selected) ?? 0
        withAnimation(reduced ? nil : .easeInOut(duration: 0.38)) {
            stage.selected = roster[(index + delta + roster.count) % roster.count]
        }
    }
    var body: some View {
        VStack(spacing: 12) {
            GeometryReader { proxy in
                let travel = -proxy.frame(in: .named("collection")).minY
                ZStack(alignment: .bottom) {
                    Color.indigo.opacity(0.25)
                    Artwork(shell: stage.selected, type: "art")
                        .scaledToFill().frame(width: proxy.size.width, height: proxy.size.height)
                        .offset(y: reduced ? 0 : min(65, max(-18, travel * 0.21)))
                        .overlay(LinearGradient(colors: [.black.opacity(0.12), .clear, .black.opacity(0.25)], startPoint: .top, endPoint: .bottom))
                    VStack(spacing: 0) {
                        Spacer()
                        ZStack(alignment: .bottom) {
                            Ellipse().fill(.white.opacity(0.32)).frame(width: 225, height: 40).blur(radius: 14)
                            Ellipse().fill(Color(red: 0.57, green: 0.67, blue: 0.83)).frame(width: 212, height: 40).offset(y: 7)
                            Ellipse().fill(LinearGradient(colors: [.white, Color(red: 0.81, green: 0.88, blue: 1)], startPoint: .top, endPoint: .bottom))
                                .frame(width: 212, height: 40).overlay(Ellipse().stroke(.white.opacity(0.9), lineWidth: 2))
                            Ellipse().fill(.black.opacity(departed ? 0 : 0.17)).frame(width: 76, height: 12).blur(radius: 4).offset(y: -13)
                            Ellipse().stroke(Color.indigo.opacity(departed ? 0.42 : 0), lineWidth: 1.5)
                                .frame(width: 144, height: 26).offset(y: -7)
                            ShellActor(shell: stage.selected, action: stage.actions[stage.selected.id] ?? "idle",
                                       paused: departed)
                                .id(stage.selected.id)
                                .modifier(PedestalActorZoom(height: stage.selected.id == "ghostshell" ? 84 : 122))
                                .padding(.bottom, 15).contentShape(Rectangle())
                                .scaleEffect(departed && !reduced ? 0.58 : 1)
                                .offset(y: departed && !reduced ? -62 : 0).opacity(departed ? 0 : 1)
                                .allowsHitTesting(!departed).accessibilityHidden(departed)
                                .onTapGesture {
                                    MobileGrowth.shared.earn(stage.selected.id, "tap")
                                    if !reduced { stage.play(stage.selected, "jump") }
                                }
                        }
                        .animation(reduced ? nil : (departed ? .easeIn(duration: 0.38) :
                            .spring(response: 0.44, dampingFraction: 0.74)), value: departed)
                        .padding(.bottom, 22)
                    }
                    HStack {
                        ForEach([-1, 1], id: \.self) { delta in
                            if delta == 1 { Spacer() }
                            Button { step(delta) } label: {
                                Image(systemName: delta == 1 ? "chevron.right" : "chevron.left")
                                    .font(.system(size: 16, weight: .bold)).frame(width: 44, height: 44)
                                    .background(.regularMaterial, in: Circle())
                            }
                            .accessibilityLabel(delta == 1 ? "Next shell" : "Previous shell")
                            .accessibilityIdentifier(delta == 1 ? "next" : "previous")
                        }
                    }.padding(12).padding(.bottom, 68)
                }
                .frame(width: proxy.size.width, height: proxy.size.height)
                .clipShape(RoundedRectangle(cornerRadius: 27))
                .contentShape(Rectangle())
                .modifier(CharacterZoom(level: $zoom, enabled: !departed, swipe:
                    DragGesture(minimumDistance: 20).onEnded { value in
                        if abs(value.translation.width) > max(42, abs(value.translation.height) * 1.4) {
                            step(value.translation.width < 0 ? 1 : -1)
                        }
                    }))
                .onChange(of: stage.selected.id) { _ in zoom = 0 }
                .onChange(of: departed) { _ in zoom = 0 }
                .overlay(alignment: .top) { ModePicker().padding(.top, 10) }
                .overlay(alignment: .topTrailing) {
                    if !departed { CharacterZoomButton(level: $zoom).padding(10) }
                }
            }.frame(height: 236)
            VStack(spacing: 3) {
                Text(stage.selected.name).font(.system(.title, design: .rounded, weight: .bold))
                    .accessibilityIdentifier("selectedShell")
                Text(stage.selected.role).font(.subheadline.weight(.medium)).foregroundStyle(.secondary)
            }
            .contentShape(Rectangle()).onTapGesture { stage.inspect(stage.selected) }
            .accessibilityElement(children: .combine).accessibilityAddTraits(.isButton)
            .accessibilityHint("Open shell card")
        }
    }
}

struct SwarmBanner: View {
    @EnvironmentObject var stage: Stage
    var body: some View {
        VStack(spacing: 13) {
            ZStack(alignment: .top) {
                Color.indigo.overlay { Artwork(shell: stage.selected, type: "roofs").scaledToFill() }.clipped()
                HStack(alignment: .bottom, spacing: 0) {
                    ForEach(stage.crew) { shell in
                        Button { stage.play(shell, "cheer") } label: {
                            ShellActor(shell: shell, action: stage.actions[shell.id] ?? "idle").frame(maxWidth: 106, maxHeight: 105)
                        }
                    }
                }.frame(height: 115).padding(.top, 96)
                ModePicker().padding(.top, 10)
            }.frame(height: 236).clipShape(RoundedRectangle(cornerRadius: 27))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 9) {
                    ForEach(stage.slots()) { slot in
                        let shell = Shell.find(slot.current)
                        let chosen = stage.crew.contains(shell)
                        VStack(spacing: 0) {
                        Button { stage.changeCrew(shell) } label: {
                            Artwork(shell: shell).scaledToFit().padding(6).frame(width: 50, height: 50)
                                .background(chosen ? Color.indigo.opacity(0.13) : Color.paper, in: RoundedRectangle(cornerRadius: 15))
                                .overlay(RoundedRectangle(cornerRadius: 15).stroke(chosen ? Color.indigo : .clear, lineWidth: 2))
                        }.disabled(!chosen && stage.crew.count >= 3)
                        .accessibilityLabel(shell.name)
                        .accessibilityAddTraits(chosen ? .isSelected : [])
                            if slot.members.count > 1 {
                                StyleButton(slot: slot, select: false)
                            }
                        }
                    }
                }.padding(3)
            }
            Text("Choose up to three companions").font(.footnote).foregroundStyle(.secondary)
        }
    }
}

struct DeployButton: View {
    @EnvironmentObject private var stage: Stage
    @Environment(\.scenePhase) private var phase
    @RuntimeSetting("floatOnDeploy") private var floatOnDeploy = true
    @RuntimeSetting("live") private var live = true
    @State private var showWidgetHelp = false
    var cardShell: Shell? = nil
    private var onCard: Bool { cardShell != nil }
    private var targetShell: Shell { cardShell ?? stage.selected }

    private var active: Bool { onCard ? stage.deployed.contains(targetShell) : stage.active }
    private var solo: Bool { onCard || !stage.swarm }
    private var hasScene: Bool {
        solo && Bundle.main.url(forResource: targetShell.id, withExtension: "mp4", subdirectory: "Scenes") != nil
    }
    private var canFloat: Bool { hasScene && AVPictureInPictureController.isPictureInPictureSupported() }
    private var canGoLive: Bool {
        if #available(iOS 16.2, *), live, phase == .active {
            return ActivityAuthorizationInfo().areActivitiesEnabled
        }
        return false
    }
    private var defaultTarget: DeploymentTarget {
        if canFloat && floatOnDeploy { return .scene }
        return canGoLive ? .liveActivity : .inApp
    }
    private var hint: String {
        if active { return "Tap to chat · Hold for tools" }
        switch defaultTarget {
        case .scene: return "Picture in Picture"
        case .liveActivity: return "In app + Live Activity"
        case .inApp: return "In app only"
        }
    }

    private func deploy(_ target: DeploymentTarget) {
        if let cardShell { stage.selected = cardShell; stage.swarm = false }
        stage.deploy(to: target)
    }

    private func primaryAction() {
        if !UIAccessibility.isReduceMotionEnabled { UIImpactFeedbackGenerator(style: .soft).impactOccurred() }
        if !active {
            deploy(defaultTarget)
        } else if onCard {
            stage.recall(targetShell)
            stage.expanded = false
        } else {
            stage.openTray = nil
            stage.replace(with: [])
        }
    }

    private var ink: Color { active ? .primary : .white }
    private var fill: Color { active ? Color(uiColor: .secondarySystemBackground) : .cobalt }

    private var destinations: some View {
        Menu {
            Button { deploy(.inApp) } label: {
                Label("In app only", systemImage: "iphone")
            }.accessibilityIdentifier("deploy.inApp")
            if canGoLive {
                Button { deploy(.liveActivity) } label: {
                    Label("Lock Screen", systemImage: "lock.rectangle")
                    Text("Live Activity and Dynamic Island")
                }.accessibilityIdentifier("deploy.live")
            }
            if hasScene {
                Button { deploy(.scene) } label: {
                    Label(canFloat ? "Picture in Picture" : "Play scene",
                          systemImage: canFloat ? "pip.enter" : "play.rectangle")
                    Text(canFloat ? "Float over Home and other apps" : "Watch inside GhostShell")
                }.accessibilityIdentifier("deploy.scene")
            }
            Divider()
            Button { showWidgetHelp = true } label: {
                Label("Home Screen widget…", systemImage: "square.grid.2x2")
            }.accessibilityIdentifier("deploy.widget")
        } label: {
            Image(systemName: "chevron.down")
                .font(.system(size: 15, weight: .bold, design: .rounded))
                .frame(width: 48, height: 50)
                .contentShape(Rectangle())
        }
        .menuOrder(.fixed)
        .accessibilityLabel("Deployment options")
        .accessibilityIdentifier("deploy.options")
    }

    var body: some View {
        VStack(spacing: 7) {
            HStack(spacing: 0) {
                Button(action: primaryAction) {
                    HStack(spacing: onCard ? 4 : 8) {
                        if active || !onCard { Glyph(active ? "Recall" : "Deploy", onCard ? 16 : 22) }
                        Text(active ? "Recall" : "Deploy").font(.headline).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .padding(.horizontal, onCard ? 8 : 22).frame(maxWidth: onCard ? .infinity : nil, minHeight: 50).contentShape(Rectangle())
                }
                .accessibilityLabel(active ? "Recall" : "Deploy")
                .accessibilityHint(active ? "" : hint)
                .accessibilityIdentifier(active ? "recall" : "deploy")
                if !active {
                    Rectangle().fill(ink.opacity(0.32)).frame(width: 1, height: 24)
                        .accessibilityHidden(true)
                    destinations
                } else if !onCard && hasScene {
                    Rectangle().fill(ink.opacity(0.2)).frame(width: 1, height: 24)
                        .accessibilityHidden(true)
                    Button {
                        stage.openTray = nil
                        stage.sceneShell = stage.selected
                    } label: {
                        Image(systemName: canFloat ? "pip.enter" : "play.rectangle")
                            .font(.headline).frame(width: 48, height: 50).contentShape(Rectangle())
                    }
                    .accessibilityLabel(canFloat ? "Picture in Picture" : "View scene")
                    .accessibilityIdentifier("openScene")
                }
            }
            .foregroundStyle(ink).tint(ink)
            .background(fill, in: Capsule())
            if !onCard {
                Text(hint).font(.footnote).foregroundStyle(.secondary)
            }
        }
        .sheet(isPresented: $showWidgetHelp) { WidgetSetup(shell: targetShell) }
    }
}
