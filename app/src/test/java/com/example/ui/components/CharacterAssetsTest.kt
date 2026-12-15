package com.example.ui.components

import android.content.Context
import android.graphics.BitmapFactory
import androidx.test.core.app.ApplicationProvider
import com.example.ui.components.overlay.CompanionLighting
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.awt.image.BufferedImage

internal fun assertVisibleCells(strip: BufferedImage, action: String) {
    for (frame in 0 until 24) {
        val visible = (40 until 236 step 8).any { y ->
            (40 until 216 step 8).any { x -> strip.getRGB(frame * 256 + x, y) ushr 24 > 16 }
        }
        assertTrue("$action frame $frame is empty", visible)
    }
}

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class CharacterAssetsTest {
    @Test
    fun cleanAndSavedNamesUseTheSameCatalogEntryAndPackagedStrips() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val available = CompanionShellRegistry.getAvailableShells(context)
        SpriteAtlasCache.clear()
        try {
            for ((folder, logical) in mapOf("cyber_ta" to "antigravity_ta_24fps", "starlight_witch" to "antigravity_witch_24fps")) {
                val id = "${logical}_shimeji"
                assertEquals(1, available.count { it.id == id })
                assertEquals(folder, CharacterAssets.directory(logical))
                for (alias in listOf(folder, "${folder}_shimeji", logical, id)) {
                    assertEquals(id, CompanionShellRegistry.find(alias).id)
                    assertEquals(CompanionLighting.profileFor(id), CompanionLighting.profileFor(alias))
                    assertEquals(CompanionActionRegistry.getActionsForShell(id).map { it.key },
                        CompanionActionRegistry.getActionsForShell(alias).map { it.key })
                    assertEquals(logical to "walk", resolve24FpsStripPlacement(alias, AvatarState.WALKING, 2))
                }
                for (asset in listOf("preview.png", "idle.gif")) {
                    CharacterAssets.open(context.assets, "characters/$folder/$asset").use {
                        assertNotNull(BitmapFactory.decodeStream(it))
                    }
                }
                assertNotNull(SpriteAtlasCache.getSpriteSheet(context, logical))
                for (key in listOf("idle", "walk")) {
                    val strip = SpriteAtlasCache.getLocomotionStrip(context, logical, key)
                    assertEquals(24, strip?.frameCount)
                    assertSame(strip, SpriteAtlasCache.getLocomotionStrip(context, folder, key))
                }
            }
            assertEquals(7200L, CompanionActionRegistry.getActionHoldDurationMs("hex_sigil_cast", "starlight_witch_shimeji"))
        } finally {
            SpriteAtlasCache.clear()
        }
    }
}
