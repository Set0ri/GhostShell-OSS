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
    @Test fun acceptsBothRepositoryNamesAndRejectsUnrelatedCatalogs() {
        fun parse(repo: String) = ShellDexCatalog.parse(
            """{"version":1,"repository":"https://github.com/Set0ri/$repo","shells":[]}"""
        )
        parse("Shelldex")
        parse("GhostShell-shell-packs")
        assertTrue(runCatching { parse("Shelldex-copy") }.exceptionOrNull() is IllegalArgumentException)
    }

    @Test fun bundledIndexCanBeSearchedOffline() {
        val catalog = ShellDexCatalog.load(ApplicationProvider.getApplicationContext<Context>())
        assertTrue(catalog.search("  ").isEmpty())
        assertTrue(catalog.search("AUTOMATA").any { it.slug == "automata_blade" })
    }
}
