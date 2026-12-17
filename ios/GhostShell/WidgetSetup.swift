import SwiftUI
import PhotosUI

struct WidgetSetup: View {
    var shell: Shell?
    @Environment(\.dismiss) private var dismiss
    @State private var position: HomePosition = .one
    @State private var size: HomeSize = .medium
    @State private var companion = HomeCompanion()
    @State private var wallpaper: CGImage?
    @State private var photo: PhotosPickerItem?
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
        companion = preferences[position] ?? store.companion
        if let shell { companion.select(shell.id, shell.name) }
        companion.tools = false
        loadImage()
    }

    private func loadImage() {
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
                HomeStore(position: slot).save(value)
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
        return HomeSurface(shell: companion, size: size, position: position) { key in
            withAnimation(.easeInOut(duration: 0.25)) { companion.apply(key) }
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
                PhotosPicker(selection: $photo, matching: .images, preferredItemEncoding: .current) {
                    Label(patch == nil ? "Match wallpaper" : "Choose screenshot", systemImage: "photo")
                }
                .accessibilityIdentifier("home.photo")
                Spacer()
                if loadingPhoto { ProgressView() }
                if wallpaper != nil {
                    Button("Align") { editor = true }.accessibilityIdentifier("home.align")
                }
                if patch != nil {
                    Button {
                        update(nil)
                    } label: { Image(systemName: "xmark.circle.fill").frame(width: 38, height: 38) }
                    .accessibilityLabel("Clear wallpaper")
                }
            }.font(.subheadline.bold()).frame(minHeight: 40)
            Text("Pick a full screenshot with the widget area empty. Only its crop is saved. After moving the widget, realign it here.")
                .font(.footnote).foregroundStyle(.secondary)
            if measured == nil {
                Text("For an exact frame size, add the widget to your Home Screen first.")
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
                        Text("Chat").tag(true)
                        Text("Tools").tag(false)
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
                    Text("Your shell changes pose when iOS refreshes the widget. Use the standard Home Screen style to show your wallpaper crop.")
                        .font(.footnote).foregroundStyle(.secondary)
                    DisclosureGroup("How to add a widget") {
                        Text("Home Screen · Touch and hold an empty spot. Choose Edit → Add Widget or +, then search for GhostShell. Hold the widget and choose Edit Widget to select a saved position.\n\nLock Screen · Hold the Lock Screen, tap Customize, then Add Widgets and select GhostShell.")
                            .font(.subheadline).padding(.top, 8)
                    }
                }.padding(20)
            }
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
            .task(id: photo) {
                guard let photo else { return }
                loadingPhoto = true
                let image = await readWallpaper(photo)
                guard !Task.isCancelled else { return }
                loadingPhoto = false
                self.photo = nil
                guard let image, abs((CGFloat(image.width) / CGFloat(image.height)) / (screen.width / screen.height) - 1) < 0.015 else {
                    message = "Use an uncropped screenshot from this device in the same orientation."
                    return
                }
                wallpaper = image
                editor = true
            }
            .fullScreenCover(isPresented: $editor) {
                if let wallpaper {
                    WallpaperEditor(source: wallpaper, widget: dimensions, screen: screen, shell: companion, measured: measured != nil,
                                    commit: { updated in
                        let pixels = CGSize(width: wallpaper.width, height: wallpaper.height)
                        let frame = updated.pixelRect(in: pixels, screen: screen, widget: dimensions)
                        if let crop = wallpaper.cropping(to: frame) {
                            area = updated
                            update(UIImage(cgImage: crop))
                        }
                    }, area: area)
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
