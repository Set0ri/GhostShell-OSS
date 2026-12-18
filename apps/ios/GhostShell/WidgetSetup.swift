import SwiftUI
import PhotosUI
import UniformTypeIdentifiers

struct WidgetSetup: View {
    var shell: Shell?
    @Environment(\.dismiss) private var dismiss
    @State private var position: HomePosition = .one
    @State private var size: HomeSize = .medium
    @State private var companion = HomeCompanion()
    @State private var previewDrawing: WidgetCrossing.Drawing?
    @State private var replay = 0
    @State private var wallpaper: CGImage?
    @State private var photos = [PhotosPickerItem]()
    @State private var guide: CGImage?
    @State private var aligned = false
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var editor = false
    @State private var area = WallpaperPlacement()
    @State private var patch: UIImage?
    private struct BackgroundDraft {
        let area: WallpaperPlacement
        let image: UIImage?
    }
    @State private var changes: [HomePosition: [HomeSize: BackgroundDraft]] = [:]
    @State private var preferences: [HomePosition: HomeCompanion] = [:]
    @State private var message = ""
    @State private var saved = false
    @State private var initialized = false
    @State private var loadingPhoto = false

    private var store: HomeStore { HomeStore(position: position) }
    private var screen: CGSize { UIScreen.main.bounds.size }
    private var measured: CGSize? { HomeStore.measured(size) }
    private var dimensions: CGSize { measured ?? size.estimate(on: screen) }

    private func load() {
        wallpaper = nil
        guide = nil
        companion = preferences[position] ?? store.companion
        if let shell { companion.select(shell.id, shell.name) }
        companion.tools = false
        replay = 0
        loadImage()
    }

    private func loadImage() {
        aligned = false
        if let draft = changes[position]?[size] {
            patch = draft.image
            area = draft.area
        } else {
            patch = store.image(size)
            area = store.placement(size)
        }
        if measured != nil { area.zoom = 1 }
    }

    private func update(_ background: UIImage?) {
        patch = background
        changes[position, default: [:]][size] = BackgroundDraft(area: area, image: background)
        preferences[position] = companion
    }

    private func apply(_ selection: WallpaperPlacement) {
        guard let wallpaper else { return }
        let pixels = CGSize(width: wallpaper.width, height: wallpaper.height)
        let frame = selection.pixelRect(in: pixels, screen: screen, widget: dimensions)
        if let crop = wallpaper.cropping(to: frame) {
            area = selection
            update(UIImage(cgImage: crop))
        }
    }

    private func match(_ items: [PhotosPickerItem]) async {
        guard let first = items.first else { return }
        loadingPhoto = true
        defer {
            if !Task.isCancelled {
                loadingPhoto = false
                photos = []
            }
        }
        let firstImage = await readWallpaper(first)
        let secondImage = items.count == 2 ? await readWallpaper(items[1]) : nil
        await match(firstImage, secondImage, hasGuide: items.count == 2)
    }

    private func pastedImage(_ provider: NSItemProvider) async -> CGImage? {
        guard let format = provider.registeredTypeIdentifiers.first(where: { UTType($0)?.conforms(to: .image) == true }) else { return nil }
        let data: Data? = await withCheckedContinuation { continuation in
            _ = provider.loadDataRepresentation(forTypeIdentifier: format) { data, _ in
                continuation.resume(returning: data)
            }
        }
        guard let data else { return nil }
        return decodeWallpaper(data)
    }

    private func paste(_ providers: [NSItemProvider]) {
        guard !loadingPhoto, let first = providers.first else { return }
        guard providers.count <= 2 else { message = "Copy just the clean screenshot and its guide."; return }
        loadingPhoto = true
        Task { @MainActor in
            defer { loadingPhoto = false }
            let clean = await pastedImage(first)
            let widget = providers.count == 2 ? await pastedImage(providers[1]) : nil
            await match(clean, widget, hasGuide: providers.count == 2)
        }
    }

    private func match(_ firstImage: CGImage?, _ secondImage: CGImage?, hasGuide: Bool) async {
        guard !Task.isCancelled else { return }
        guard let clean = firstImage,
              abs((CGFloat(clean.width) / CGFloat(clean.height)) / (screen.width / screen.height) - 1) < 0.015 else {
            message = "Use an uncropped screenshot from this device in the same orientation."
            return
        }
        wallpaper = clean
        aligned = false
        guide = nil
        guard hasGuide else { editor = true; return }
        guard let second = secondImage, second.width == clean.width, second.height == clean.height else {
            message = "Both screenshots need the same dimensions. Choose another pair or tap Align."
            return
        }
        guide = second
        let pixels = CGSize(width: clean.width, height: clean.height)
        let footprint = area.pixelRect(in: pixels, screen: screen, widget: dimensions).size
        let center = await Task.detached(priority: .userInitiated) {
            WallpaperMatch.locate(source: clean, guide: second, footprint: footprint)
        }.value
        guard !Task.isCancelled else { return }
        guard let center else { editor = true; return }
        let target = WallpaperPlacement(x: center.x, y: center.y, zoom: area.zoom)
        withAnimation(reduced ? nil : .easeInOut(duration: 0.35)) {
            apply(target)
            aligned = true
        }
    }

    private func save() {
        guard HomeStore.defaults != nil else {
            message = "App Group unavailable. Check that the app and widget use the same App Group in Signing & Capabilities."
            return
        }
        do {
            for (slot, drafts) in changes {
                for (family, draft) in drafts {
                    try HomeStore(position: slot).setCrop(draft.image?.cgImage, area: draft.area, size: family)
                }
            }
            preferences[position] = companion
            for (slot, draft) in preferences {
                var value = draft
                value.tools = false
                HomeStore(position: slot).save(value, welcoming: true)
            }
            saved = true
        } catch { message = "Couldn’t save the crop. Choose a screenshot and try again." }
    }

    private var installation: String {
        if #available(iOS 17, *) {
            return "Add the " + size.id + " GhostShell widget to your Home Screen. Hold it and choose Edit Widget → Position " + String(position.number) + "."
        }
        return "Hold an empty spot on the Home Screen, tap + and add the " + size.id + " GhostShell widget."
    }

    private var preview: some View {
        let w = dimensions.width, h = dimensions.height
        let ratio = min(1, (screen.width - 44) / max(1, w), 274 / max(1, h))
        return HomeSurface(shell: companion, size: size, position: position, drawing: previewDrawing) { key in
            withAnimation(.easeInOut(duration: 0.25)) { companion.apply(key) }
            replay = key == "play" ? replay + 1 : 0
        }
        .task(id: replay) {
            previewDrawing = nil
            guard replay > 0, !reduced, let run = WidgetCrossing.load(companion.id, preview: true) else { return }
            for drawing in run.drawings {
                guard !Task.isCancelled else { return }
                previewDrawing = drawing
                try? await Task.sleep(nanoseconds: UInt64((drawing.end - drawing.start) * 1e9))
            }
            if !Task.isCancelled { previewDrawing = nil }
        }
        .background(HomeBackground(image: patch))
        .frame(width: w, height: h)
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
        .scaleEffect(ratio)
        .frame(width: w * ratio, height: h * ratio)
        .shadow(color: .black.opacity(0.09), radius: 8, y: 4)
        .frame(maxWidth: .infinity)
    }

    private var backdrop: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                PhotosPicker(selection: $photos, maxSelectionCount: 2, selectionBehavior: .ordered, matching: .images, preferredItemEncoding: .current) {
                    Label(patch == nil ? "Match wallpaper" : "Replace", systemImage: "photo")
                }
                .accessibilityIdentifier("home.photo")
                Spacer()
                if loadingPhoto { ProgressView() }
                if wallpaper == nil {
                    PasteButton(supportedContentTypes: [.image], payloadAction: paste)
                        .labelStyle(.iconOnly)
                        .accessibilityLabel("Paste screenshots")
                        .accessibilityIdentifier("home.paste")
                }
                if wallpaper != nil {
                    Button("Align") { editor = true }.accessibilityIdentifier("home.align")
                }
                if patch != nil {
                    Button {
                        aligned = false
                        update(nil)
                    } label: { Image(systemName: "xmark.circle.fill").frame(width: 38, height: 38) }
                    .accessibilityLabel("Clear wallpaper")
                }
            }.font(.subheadline.bold()).frame(minHeight: 40)
            if aligned {
                Label("Wallpaper matched", systemImage: "checkmark.circle.fill")
                    .font(.subheadline.weight(.semibold)).foregroundStyle(Color.cobalt)
                    .accessibilityIdentifier("home.matched")
            } else if patch == nil {
                Text("Choose two screenshots in order. First the empty space, then the widget in place. Choose just one to align by hand.")
                    .font(.footnote).foregroundStyle(.secondary)
                if measured == nil {
                    Text("Add the widget first for an exact size.").font(.footnote).foregroundStyle(.secondary)
                }
            } else {
                Text("Only the crop is saved. Match again if you move the widget.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var options: some View {
        VStack(spacing: 14) {
            if #available(iOS 17, *) {
                HStack {
                    Text("Tap shell")
                    Spacer()
                    Picker("Tap shell", selection: $companion.directChat) {
                        Text("Tools").tag(false)
                        Text("Chat").tag(true)
                    }.labelsHidden().pickerStyle(.segmented).frame(maxWidth: 178)
                }
                Divider()
            }
            Toggle("Roam inside widget", isOn: $companion.roaming)
            Divider()
            backdrop
        }.padding(17).background(Color.paper, in: RoundedRectangle(cornerRadius: 22))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    HStack {
                        Text(companion.name).font(.title2.bold()).lineLimit(1)
                        Spacer()
                        if #available(iOS 17, *) {
                            Picker("Position", selection: $position) {
                                ForEach(HomePosition.allCases) { slot in Text("Position \(slot.number)").tag(slot) }
                            }.labelsHidden().pickerStyle(.menu).accessibilityIdentifier("home.position")
                        }
                    }
                    Picker("Widget size", selection: $size) {
                        ForEach(HomeSize.allCases) { item in Text(item.id.capitalized).tag(item) }
                    }.pickerStyle(.segmented)
                    preview
                    options
                    Text("Your shell takes short walks and jumps when iOS updates the widget. Tap the shell for tools or choose Chat above.")
                        .font(.footnote).foregroundStyle(.secondary)
                    DisclosureGroup("How to add a widget") {
                        Text("Hide names · Hold the Home Screen, choose Edit → Customize, then select Large. This affects all icons and widgets. Set the size before matching your wallpaper.\n\nHome Screen · Touch and hold an empty spot. Choose Edit → Add Widget or +, then search for GhostShell. Hold the widget and choose Edit Widget to select a saved position.\n\nLock Screen · Hold the Lock Screen, tap Customize, then Add Widgets and select GhostShell.")
                            .font(.subheadline).padding(.top, 8)
                    }
                }.padding(20)
            }
            .disabled(loadingPhoto)
            .background(Color(uiColor: .systemGroupedBackground))
            .navigationTitle("Home Screen").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { save() }.disabled(loadingPhoto).accessibilityIdentifier("home.save")
                }
            }
            .onAppear { if !initialized { initialized = true; load() } }
            .onChange(of: position) { _ in load() }
            .onChange(of: size) { _ in loadImage() }
            .onChange(of: companion) { value in
                if changes[position] != nil || value.directChat != store.companion.directChat || value.roaming != store.companion.roaming {
                    preferences[position] = value
                }
            }
            .task(id: photos) { await match(photos) }
            .fullScreenCover(isPresented: $editor) {
                if let wallpaper {
                    WallpaperEditor(source: wallpaper, widget: dimensions, screen: screen, shell: companion,
                                    measured: measured != nil, commit: { updated in
                        aligned = false
                        apply(updated)
                    }, area: area, initialGuide: guide)
                }
            }
            .alert("Wallpaper", isPresented: Binding(get: { !message.isEmpty }, set: { if !$0 { message = "" } })) {
                Button("OK") {}
            } message: { Text(message) }
            .alert("Widget saved", isPresented: $saved) {
                Button("Done") { dismiss() }.accessibilityIdentifier("home.done")
            } message: {
                Text(installation)
            }
        }
    }
}
