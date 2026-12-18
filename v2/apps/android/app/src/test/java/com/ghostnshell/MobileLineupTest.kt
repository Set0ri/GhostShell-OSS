package com.ghostnshell

import com.ghostnshell.engine.MobileLineup
import com.ghostnshell.engine.numInt
import com.ghostnshell.overlay.ShellShortcuts
import org.junit.Assert.*
import org.junit.Test

class MobileLineupTest : EngineFixtureTest() {
    @Test fun soloAndSwarmShareOnlyTheSelectedCompanion() {
        val engine = NativeEngine.ensureSharedHandle()
        try {
            val original = ShellShortcuts.crew(engine).single()
            val ghost = original.numInt("companion_id")
            val crew = MobileLineup.preview(listOf("ghostshell", "ignis", "vesper"), emptyList(),
                listOf("ghostshell"), "ghostshell")
            assertEquals(3, crew.size)
            assertFalse(MobileLineup.matches(ShellShortcuts.crew(engine), crew))
            assertEquals(ghost, MobileLineup.deploy(engine, crew))
            assertTrue(MobileLineup.matches(ShellShortcuts.crew(engine), crew.reversed()))
            val ignis = ShellShortcuts.crew(engine)[1].numInt("companion_id")
            assertEquals(ignis, MobileLineup.deploy(engine, listOf("ignis")))
            assertEquals(ignis, ShellShortcuts.crew(engine).single().numInt("companion_id"))
            assertEquals(ignis, MobileLineup.deploy(engine, listOf("ignis")))
        } finally {
            NativeEngine.destroy(engine)
        }
    }

    @Test fun invalidAdditionDoesNotReplaceTheCurrentShell() {
        val engine = NativeEngine.create(spawnDefaults = false)
        try {
            val ghost = MobileLineup.deploy(engine, listOf("ghostshell"))
            val failure = runCatching { MobileLineup.deploy(engine, listOf("ignis", "missing_android_shell")) }
            assertTrue(failure.isFailure)
            assertEquals(ghost, ShellShortcuts.crew(engine).single().numInt("companion_id"))
        } finally {
            NativeEngine.destroy(engine)
        }
    }

    @Test fun restoredChoicesUseCatalogIdsAndSkipUnavailableShells() {
        val options = listOf("ghostshell", "ignis", "cyber_ta")
        val saved = listOf("ignis", "missing", "antigravity_ta_24fps", "cyber_ta")
        assertEquals(listOf("ignis", "cyber_ta"),
            MobileLineup.preview(options, saved, listOf("ghostshell", "ignis"), "ghostshell"))
        assertEquals(listOf("ghostshell", "ignis"),
            MobileLineup.preview(options, listOf("missing"), listOf("ghostshell_mech", "ignis"), "ignis"))
    }
}
