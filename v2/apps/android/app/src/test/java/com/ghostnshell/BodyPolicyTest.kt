package com.ghostnshell

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.overlay.BodyPolicy
import org.json.JSONArray
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class BodyPolicyTest {
    @Test fun fixtureParityAndInstalledArtwork() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val body = requireNotNull(BodyPolicy.load(context))
        val fixtures = JSONArray(context.assets.open("behavior/fixtures.json").bufferedReader().use { it.readText() })
        for (i in 0 until fixtures.length()) {
            val row = fixtures.getJSONObject(i)
            val files = row.getJSONArray("clips")
            val clips = (0 until files.length()).map { files.getString(it) }.toSet()
            val actor = body.actor(i, "test")
            actor.ready[row.optString("cooldown")] = 1000L
            val result = requireNotNull(body.choose(actor, clips, row.getString("profile"), 0,
                row.optBoolean("surfaces"), row.optBoolean("peers"), draw = row.getDouble("draw")))
            assertEquals("row $i", row.getString("expect"), result.family)
            assertTrue(clips.containsAll(result.sequence))
            assertTrue(body.actor(i, "replacement").ready.isEmpty())
        }
    }
}
