package com.ghostnshell.engine

import java.io.File
import kotlin.math.max

class CharacterStudioKt {
    var unlockedStep: Int = 1
    var name: String = ""
    var description: String = ""
    var bio: String = ""
    var speechCadence: String = "Chill"
    var traits: List<String> = emptyList()
    var referenceImages: List<String> = emptyList()
    var anchorY: Float = 0.92f
    var pipeline: String = "STRIP_1XN"
    var recipeIds: List<String> = emptyList()
    var compiledShellId: String? = null

    fun reset() {
        unlockedStep = 1
        name = ""
        description = ""
        bio = ""
        speechCadence = "Chill"
        traits = emptyList()
        referenceImages = emptyList()
        pipeline = "STRIP_1XN"
        recipeIds = emptyList()
        compiledShellId = null
    }

    fun step1(charName: String, desc: String, charTraits: List<String>, charBio: String, cadence: String): Result<Unit> {
        if (charName.isBlank()) return Result.failure(IllegalArgumentException("Character name is required"))
        name = charName.trim()
        description = desc.trim().ifEmpty { "Custom Studio companion" }
        traits = charTraits.ifEmpty { listOf("Expressive") }
        bio = charBio.trim().ifEmpty { description }
        speechCadence = cadence.ifBlank { "Chill" }
        unlockedStep = max(unlockedStep, 2)
        return Result.success(Unit)
    }

    fun step2(images: List<String>, anchor: Float?): Result<Unit> {
        if (unlockedStep < 2) return Result.failure(IllegalStateException("Complete Step 1 first"))
        if (images.isEmpty()) return Result.failure(IllegalArgumentException("At least 1 reference image required"))
        referenceImages = images
        if (anchor != null && anchor.isFinite()) anchorY = anchor.coerceIn(0.1f, 1.0f)
        unlockedStep = max(unlockedStep, 3)
        return Result.success(Unit)
    }

    fun step3(pipe: String): Result<Unit> {
        if (unlockedStep < 3) return Result.failure(IllegalStateException("Complete Step 2 first"))
        val norm = pipe.trim().uppercase()
        if (norm !in VALID_PIPELINES) return Result.failure(IllegalArgumentException("Unsupported pipeline '$pipe'"))
        pipeline = norm
        unlockedStep = max(unlockedStep, 4)
        return Result.success(Unit)
    }

    fun step4(recipes: List<String>): Result<ShellRecord> {
        if (unlockedStep < 4) return Result.failure(IllegalStateException("Complete Step 3 first"))
        recipeIds = recipes.ifEmpty { listOf("eat_popcorn") }
        return Result.success(buildPlayableRecord())
    }

    fun buildPlayableRecord(): ShellRecord {
        val baseSlug = name.lowercase().replace(Regex("[^a-z0-9]+"), "_").trim('_').ifEmpty { "studio_companion" }
        val slug = if (baseSlug.endsWith("_shimeji")) baseSlug else "${baseSlug}_shimeji"
        compiledShellId = slug
        return ShellRecord(
            id = slug,
            name = name.ifBlank { "Studio Companion" },
            date = "2026-10-27",
            downloadCount = 1L,
            themeName = "Studio Liquid Glass",
            themeHex = "#EDE9FE",
            accentHex = "#818CF8",
            textHex = "#F1F5F9",
            behaviorArchetype = "CHIBI_CELEBRATOR",
            category = "Studio Custom",
            specialActionName = recipeIds.firstOrNull() ?: "Cheer",
            quote = "${name.ifBlank { "Companion" }} reporting in from Character Studio!",
            bio = bio.ifBlank { "Compiled via 4-step GhostNShell Studio ($pipeline)." },
            personalityPrompt = "You are ${name.ifBlank { "Studio Companion" }}: ${traits.joinToString(", ")}. $description",
            appliedActions = recipeIds.toMutableList(),
            appliedRecipes = recipeIds.toMutableList(),
        )
    }

    fun compileSprites(
        blobs: List<Pair<String, ByteArray>>,
        outDir: File,
        targetRecord: ShellRecord? = null,
    ): Map<String, Any?> {
        outDir.mkdirs()
        outDir.listFiles { f -> f.name.startsWith("frame_") && f.name.endsWith(".png") }?.forEach { it.delete() }
        var frameIdx = 0
        val writtenFiles = ArrayList<String>()
        val compiledSprites = LinkedHashMap<String, String>()
        val b64Encoder = java.util.Base64.getEncoder()
        for ((fname, rawBytes) in blobs) {
            val slicedPngs = StudioImageSlicer.sliceBlob(rawBytes, fname, pipeline, frameIdx)
            for (framePng in slicedPngs) {
                val outName = "frame_%03d.png".format(frameIdx)
                val target = File(outDir, outName)
                target.writeBytes(framePng)
                if (frameIdx < 12) {
                    val b64 = b64Encoder.encodeToString(framePng)
                    compiledSprites[outName] = b64
                    if (frameIdx == 0) {
                        File(outDir, "shime1.png").writeBytes(framePng)
                        File(outDir, "idle.png").writeBytes(framePng)
                        File(outDir, "preview.png").writeBytes(framePng)
                        compiledSprites["shime1.png"] = b64
                        compiledSprites["idle.png"] = b64
                        compiledSprites["preview.png"] = b64
                    }
                }
                writtenFiles.add(target.absolutePath)
                frameIdx++
            }
        }
        targetRecord?.compiledSprites?.apply {
            clear()
            putAll(compiledSprites)
        }
        val manifestFile = File(outDir, "manifest.json")
        manifestFile.writeText(
            JsonCodec.stringify(
                linkedMapOf(
                    "shell_id" to (compiledShellId ?: outDir.name),
                    "pipeline" to pipeline,
                    "anchor_y" to anchorY,
                    "frames_sliced" to frameIdx,
                    "files" to writtenFiles,
                ),
            ),
            Charsets.UTF_8,
        )
        return linkedMapOf(
            "sliced_frame_count" to frameIdx,
            "output_dir" to outDir.absolutePath,
            "files" to writtenFiles,
            "compiled_sprites" to compiledSprites,
        )
    }

    fun toMap(): Map<String, Any?> = linkedMapOf(
        "unlocked_step" to unlockedStep,
        "name" to name,
        "description" to description,
        "bio" to bio,
        "speech_cadence" to speechCadence,
        "traits" to traits,
        "reference_images" to referenceImages,
        "anchor_y" to anchorY,
        "pipeline" to pipeline,
        "recipe_ids" to recipeIds,
        "compiled_shell_id" to compiledShellId,
    )

    companion object {
        val VALID_PIPELINES = setOf(
            "STRIP_1XN", "GRID_MXN", "GRID_4X3", "ATLAS_6X6",
            "GIF", "GIF_FRAMES", "CEL_24FPS", "VECTOR_RIG",
            "SHIMEJI_48", "LIVE_PORTRAIT", "SINGLE_IDLE",
        )

        fun inspectImageHeader(bytes: ByteArray, fname: String): Triple<Int, Int, Int> =
            StudioImageSlicer.inspectImageHeader(bytes, fname)

        fun encodeRgbaPng(width: Int, height: Int, seed: Int): ByteArray =
            StudioImageSlicer.encodeSyntheticRgbaPng(width, height, seed)
    }
}
