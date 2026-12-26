import SwiftUI
import AVKit
#if canImport(FoundationModels)
import FoundationModels
#endif

private struct PageHeading: View {
    let title: String
    let detail: String
    var body: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title).font(.system(.largeTitle, design: .rounded, weight: .bold))
            Text(detail).font(.subheadline).foregroundStyle(.secondary)
        }.frame(maxWidth: .infinity, alignment: .leading).padding(.top, 16)
    }
}

struct MotionLab: View {
    @EnvironmentObject var stage: Stage
    @RuntimeSetting("roofs") private var roofs = false
    @State private var action = "idle"
    @State private var paused = false
    var body: some View {
        ScrollView {
            VStack(spacing: 18) {
                PageHeading(title: "Motion Lab", detail: stage.selected.name + " · " + stage.selected.role)
                Color.indigo.overlay {
                    Artwork(shell: stage.selected, type: roofs ? "roofs" : "coast").scaledToFill()
                }
                .overlay {
                    ShellActor(shell: stage.selected, action: action, paused: paused).frame(width: 184, height: 176)
                }
                .frame(height: 310)
                .clipShape(RoundedRectangle(cornerRadius: 26))
                .overlay(alignment: .bottom) {
                    HStack(spacing: 12) {
                        Button { roofs.toggle() } label: { Glyph(roofs ? "SceneSun" : "SceneMoon").frame(width: 48, height: 46) }
                            .accessibilityLabel("Change scene").accessibilityIdentifier("scene")
                        Spacer()
                        Button { paused.toggle() } label: { Glyph(paused ? "MotionPlay" : "MotionPause").frame(width: 48, height: 46) }
                            .accessibilityLabel(paused ? "Play" : "Pause")
                    }.padding(6).background(.thinMaterial, in: RoundedRectangle(cornerRadius: 19)).padding(13)
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 98))], spacing: 9) {
                    ForEach(stage.selected.actions, id: \.self) { item in
                        Button {
                            action = item
                            paused = false
                            MobileGrowth.shared.earn(stage.selected.id, "play")
                            if stage.deployed.contains(stage.selected) { stage.play(stage.selected, item) }
                        } label: {
                            Text(item.capitalized).font(.subheadline.bold()).frame(maxWidth: .infinity, minHeight: 49)
                                .foregroundStyle(item == action ? Color.white : Color.primary)
                                .background(item == action ? Color.cobalt : Color.paper, in: RoundedRectangle(cornerRadius: 15))
                        }.accessibilityIdentifier("lab." + item)
                    }
                }
            }.padding(.horizontal, 18).padding(.bottom, 24)
        }
    }
}

struct Preferences: View {
    @ObservedObject private var growth = MobileGrowth.shared
    @State private var showHome = false
    @RuntimeSetting("floatOnDeploy") private var floatOnDeploy = true
    @EnvironmentObject var stage: Stage
    @RuntimeSetting("physical_behavior") private var movement = "character"
    @RuntimeSetting("window_exploration") private var exploration = "balanced"
    @RuntimeSetting("social_encounters") private var encounters = "natural"
    @RuntimeSetting("nightMode") private var dark = false
    @RuntimeSetting("live") private var live = true
    @RuntimeSetting("localAI") private var localAI = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 21) {
                PageHeading(title: "Settings", detail: "GhostShell for iPhone and iPad")
                CardBackSettings().padding(20).background(Color.paper, in: RoundedRectangle(cornerRadius: 21))
                VStack(alignment: .leading, spacing: 17) {
                    Toggle("Shell evolution", isOn: $growth.enabled)
                    Toggle("Dark appearance", isOn: $dark)
                    Picker("Movement", selection: $movement) {
                        ForEach(["character", "still", "chill", "balanced", "active"], id: \.self) {
                            Text($0.capitalized).tag($0)
                        }
                    }
                    Picker("Stage exploration", selection: $exploration) {
                        Text("Edges only").tag("edges")
                        Text("Balanced").tag("balanced")
                        Text("Adventurous").tag("adventurous")
                    }
                    Picker("Encounters", selection: $encounters) {
                        ForEach(["off", "natural", "frequent"], id: \.self) { Text($0.capitalized).tag($0) }
                    }
                    Text("Movement stays inside GhostShell. Pin a companion to keep it in place.")
                        .font(.footnote).foregroundStyle(.secondary)
                    if AVPictureInPictureController.isPictureInPictureSupported() {
                        Toggle("Default to Picture in Picture in Solo", isOn: $floatOnDeploy)
                    }
                    if #available(iOS 16.2, *) {
                        Divider()
                        Toggle("Live Activities", isOn: $live).onChange(of: live) { _ in stage.syncActivity() }
                        Text(stage.liveStatus.isEmpty ? "Keep your deployed companions on the Lock Screen and Dynamic Island where supported." : stage.liveStatus)
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                    if deviceChatAvailable {
                        Divider()
                        Toggle("Use Apple Intelligence in Chat", isOn: $localAI)
                        Text("Free text goes to the on-device model. Action shortcuts always work offline.")
                            .font(.footnote).foregroundStyle(.secondary)
                    }
                }.padding(20).background(Color.paper, in: RoundedRectangle(cornerRadius: 21))
                tip("Deploy", "On your screen", "Tap a shell to chat. Hold for tools or drag to the empty shell to recall. Use the arrow beside Deploy to choose where your shell appears.")
                Button { showHome = true } label: {
                    HStack {
                        tip("ShellPilot", "Home Screen", "Wallpaper, shell taps and widget positions")
                        Spacer()
                        Image(systemName: "chevron.right").foregroundStyle(.secondary)
                    }.multilineTextAlignment(.leading).contentShape(Rectangle())
                }.buttonStyle(.plain).accessibilityIdentifier("home.settings")
                    .sheet(isPresented: $showHome) { WidgetSetup(shell: nil) }
                if !stage.deployed.isEmpty {
                    Button { stage.replace(with: []) } label: {
                        HStack(spacing: 8) {
                            Glyph("Recall", 20)
                            Text("Recall all")
                        }
                    }.padding(15).background(Color.paper, in: RoundedRectangle(cornerRadius: 14))
                }
            }.padding(.horizontal, 20).padding(.bottom, 24)
        }
    }
    private func tip(_ icon: String, _ name: String, _ text: String) -> some View {
        HStack(alignment: .top, spacing: 13) {
            Glyph(icon, 26).foregroundStyle(Color.indigo)
            VStack(alignment: .leading, spacing: 6) {
                Text(name).font(.headline)
                Text(text).font(.subheadline).foregroundStyle(.secondary)
            }
        }
    }
}

private var deviceChatAvailable: Bool {
    #if canImport(FoundationModels)
    if #available(iOS 26, *) {
        if case .available = SystemLanguageModel.default.availability { return true }
    }
    #endif
    return false
}

struct Conversation: View {
    @EnvironmentObject var stage: Stage
    @RuntimeSetting("localAI") private var localAI = false
    @State private var draft = ""
    @State private var waiting = false
    @FocusState private var focused: Bool
    private var shell: Shell { stage.selected }
    private var thread: [Message] { stage.messages[shell.id] ?? [] }
    var body: some View {
        VStack(spacing: 12) {
            HStack(spacing: 12) {
                ShellActor(shell: shell, action: stage.actions[shell.id] ?? "idle").frame(width: 66, height: 66)
                    .contentShape(Rectangle()).onTapGesture { stage.inspect(shell) }
                    .accessibilityAddTraits(.isButton).accessibilityHint("Open shell card")
                    .background(Color.indigo.opacity(0.10), in: RoundedRectangle(cornerRadius: 20))
                VStack(alignment: .leading, spacing: 4) {
                    Text(shell.name).font(.system(.title2, design: .rounded, weight: .bold))
                        .accessibilityIdentifier("chatShell")
                    Text(deviceChatAvailable && localAI ? "Apple Intelligence · On device" : "Offline · Action chat")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                Spacer()
            }.padding(.top, 9)
            ScrollViewReader { reader in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 11) {
                        bubble("Hi, I’m \(shell.name). What should we try first?", mine: false)
                        ForEach(thread) { entry in
                            bubble(entry.text, mine: entry.mine).id(entry.id)
                        }
                        if waiting { ProgressView().padding() }
                    }.padding(.vertical, 12)
                }.scrollDismissesKeyboard(.interactively)
                    .onChange(of: thread.count) { _ in
                        if let last = thread.last { withAnimation { reader.scrollTo(last.id, anchor: .bottom) } }
                    }
            }
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(["cheer", "jump", "sleep", "idle"].filter { shell.url($0) != nil }, id: \.self) { action in
                        Button { send(action) } label: {
                            Text(action == "idle" ? "Wake" : action.capitalized).font(.subheadline.bold())
                                .padding(.horizontal, 17).frame(height: 44)
                                .foregroundStyle(Color.indigo).background(Color.indigo.opacity(0.10), in: RoundedRectangle(cornerRadius: 14))
                        }.accessibilityIdentifier("chat." + action)
                    }
                }
            }
            HStack(spacing: 8) {
                TextField("Message " + shell.name, text: $draft, axis: .vertical)
                    .onChange(of: draft) { [draft] value in
                        if value.count > draft.count { MobileGrowth.shared.earn(shell.id, "typing") }
                    }
                    .focused($focused).lineLimit(1...4).padding(.leading, 12)
                Button { send(draft) } label: {
                    Glyph("Send").foregroundStyle(.white).frame(width: 44, height: 44)
                        .background(Color.cobalt, in: RoundedRectangle(cornerRadius: 14))
                }.accessibilityLabel("Send").disabled(draft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || waiting)
            }.padding(7).background(Color.paper, in: RoundedRectangle(cornerRadius: 20)).padding(.bottom, 8)
        }.padding(.horizontal, 17)
    }
    private func bubble(_ text: String, mine: Bool) -> some View {
        Text(text).padding(.horizontal, 17).padding(.vertical, 13)
            .foregroundStyle(mine ? Color.white : Color.primary)
            .background(mine ? Color.cobalt : Color.paper, in: RoundedRectangle(cornerRadius: 19))
            .padding(mine ? .leading : .trailing, 52)
            .frame(maxWidth: .infinity, alignment: mine ? .trailing : .leading)
    }
    private func send(_ text: String) {
        let input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !input.isEmpty else { return }
        let partner = shell
        guard let plan = GhostRuntime.shared?.chat(input, name: partner.name, role: partner.role,
            actions: partner.actions, enabled: localAI, available: deviceChatAvailable) else { return }
        MobileGrowth.shared.earn(partner.id, plan.action == nil ? "chat" : "play")
        if text == draft { draft = "" }
        focused = false
        stage.messages[partner.id, default: []].append(Message(text: input == "idle" ? "Wake" : input, mine: true))
        if let action = plan.action { stage.play(partner, action) }
        Task { @MainActor in
            var answer = plan.answer
            #if canImport(FoundationModels)
            if #available(iOS 26, *), let instructions = plan.instructions, localAI {
                waiting = true
                defer { waiting = false }
                do {
                    let model = LanguageModelSession(instructions: instructions)
                    answer = try await model.respond(to: input).content
                } catch { answer = plan.failure }
            }
            #endif
            try? await Task.sleep(nanoseconds: 390_000_000)
            withAnimation(.easeOut(duration: 0.23)) {
                stage.messages[partner.id, default: []].append(Message(text: answer, mine: false))
            }
        }
    }
}
