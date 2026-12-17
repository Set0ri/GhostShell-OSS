package com.ghostnshell

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.ghostnshell.ui.ShellDexCatalog
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ShellDexCatalogTest {
    @Test fun bundledIndexCanBeSearchedOffline() {
        val catalog = ShellDexCatalog.load(ApplicationProvider.getApplicationContext<Context>())
        assertTrue(catalog.search("  ").isEmpty())
        assertTrue(catalog.search("AUTOMATA").any { it.slug == "automata_blade" })
    }
}
