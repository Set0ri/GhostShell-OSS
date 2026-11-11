package com.example.data

import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class CompanionRepository(private val companionDao: CompanionDao) {

    val profileFlow: Flow<CompanionProfile?> = companionDao.getProfileFlow()
    val chatHistoryFlow: Flow<List<ChatMessage>> = companionDao.getChatHistoryFlow()

    suspend fun getProfile(): CompanionProfile {
        return companionDao.getProfileDirect() ?: CompanionProfile()
    }

    suspend fun updateProfile(profile: CompanionProfile) = withContext(Dispatchers.IO) {
        companionDao.insertProfile(profile)
    }

    suspend fun addChatMessage(message: ChatMessage) = withContext(Dispatchers.IO) {
        companionDao.insertChatMessage(message)
    }

    suspend fun getChatHistoryDirect(): List<ChatMessage> = withContext(Dispatchers.IO) {
        companionDao.getChatHistoryDirect()
    }

    suspend fun clearChat() = withContext(Dispatchers.IO) {
        companionDao.clearChatHistory()
    }

    suspend fun prepopulateDatabaseAndCheck() = withContext(Dispatchers.IO) {
        // Only check/insert the Companion Profile
        val existingProfile = companionDao.getProfileDirect()
        if (existingProfile == null) {
            companionDao.insertProfile(CompanionProfile())
        } else {
            var updated = existingProfile
            if (existingProfile.name == "Aria" || existingProfile.name == "Toko" || existingProfile.name == "Luffy") {
                updated = updated.copy(name = "GhostShell")
            }
            if (existingProfile.selectedShellId == "aria_shimeji" || existingProfile.selectedShellId == "toko_shimeji" || existingProfile.selectedShellId == "luffy_shimeji") {
                updated = updated.copy(selectedShellId = "ghostshell_shimeji")
            }
            if (updated.userName == "Alex" || updated.userName == "User") {
                updated = updated.copy(userName = "")
            }
            if (updated.userPriorities.isBlank()) {
                updated = updated.copy(userPriorities = "")
            }
            if (updated != existingProfile) {
                companionDao.insertProfile(updated)
            }
        }
    }
}
