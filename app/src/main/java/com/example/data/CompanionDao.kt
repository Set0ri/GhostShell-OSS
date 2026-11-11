package com.example.data

import androidx.room.*
import kotlinx.coroutines.flow.Flow

@Dao
interface CompanionDao {
    // Companion Profile
    @Query("SELECT * FROM companion_profile WHERE id = 1 LIMIT 1")
    fun getProfileFlow(): Flow<CompanionProfile?>

    @Query("SELECT * FROM companion_profile WHERE id = 1 LIMIT 1")
    suspend fun getProfileDirect(): CompanionProfile?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertProfile(profile: CompanionProfile)

    @Update
    suspend fun updateProfile(profile: CompanionProfile)

    // Chat Messages
    @Query("SELECT * FROM chat_messages ORDER BY timestamp ASC")
    fun getChatHistoryFlow(): Flow<List<ChatMessage>>

    @Query("SELECT * FROM chat_messages ORDER BY timestamp ASC")
    suspend fun getChatHistoryDirect(): List<ChatMessage>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insertChatMessage(message: ChatMessage)

    @Query("DELETE FROM chat_messages")
    suspend fun clearChatHistory()
}
