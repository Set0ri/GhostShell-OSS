package com.example.data

import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Test

class CompanionRepositoryTest {
    private val legacy = CompanionProfile(
        name = "Aria",
        selectedShellId = "aria_shimeji",
        themeSelection = 2,
        userName = "Sam",
        userPriorities = "Focus"
    )

    @Test
    fun migratesClassicTokoOnlyOnce() = runTest {
        val dao = ProfileDao(legacy)
        val repository = CompanionRepository(dao)
        repository.prepopulateDatabaseAndCheck()
        repository.prepopulateDatabaseAndCheck()
        assertEquals(legacy.copy(name = "Toko", selectedShellId = "toko_shimeji"), dao.profile)
        assertEquals(1, dao.writes)
    }

    @Test
    fun migratesNameAndSelectionIndependently() = runTest {
        val custom = ProfileDao(legacy.copy(name = "Pearl"))
        CompanionRepository(custom).prepopulateDatabaseAndCheck()
        assertEquals(legacy.copy(name = "Pearl", selectedShellId = "toko_shimeji"), custom.profile)

        val luffy = ProfileDao(legacy.copy(selectedShellId = "luffy_shimeji"))
        CompanionRepository(luffy).prepopulateDatabaseAndCheck()
        assertEquals(legacy.copy(name = "Toko", selectedShellId = "luffy_shimeji"), luffy.profile)
    }

    @Test
    fun keepsCurrentTokoAndLuffyProfiles() = runTest {
        for ((name, id) in listOf(
            "Toko" to "toko_shimeji",
            "Toko" to "aria_reef_3x_shimeji",
            "Luffy" to "luffy_shimeji"
        )) {
            val saved = legacy.copy(name = name, selectedShellId = id)
            val dao = ProfileDao(saved)
            CompanionRepository(dao).prepopulateDatabaseAndCheck()
            assertEquals(saved, dao.profile)
            assertEquals(0, dao.writes)
        }
    }

    private class ProfileDao(var profile: CompanionProfile) : CompanionDao {
        var writes = 0
        override fun getProfileFlow() = flowOf(profile)
        override suspend fun getProfileDirect() = profile
        override suspend fun insertProfile(profile: CompanionProfile) {
            this.profile = profile
            writes++
        }
        override suspend fun updateProfile(profile: CompanionProfile) = insertProfile(profile)
        override fun getChatHistoryFlow() = flowOf(emptyList<ChatMessage>())
        override suspend fun getChatHistoryDirect() = emptyList<ChatMessage>()
        override suspend fun insertChatMessage(message: ChatMessage) = error("Unexpected chat write")
        override suspend fun clearChatHistory() = error("Unexpected chat deletion")
    }
}
