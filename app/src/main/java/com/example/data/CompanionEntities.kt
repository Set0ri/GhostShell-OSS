package com.example.data

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "companion_profile")
data class CompanionProfile(
    @PrimaryKey val id: Int = 1,
    val name: String = "GhostShell",
    val themeSelection: Int = 0, // 0: Neon Cosmos (Cyberpunk), 1: Autumn Forest (Warm Forest), 2: Sunset Ruby (Vibrant Ruby)
    val selectedShellId: String = "ghostshell_shimeji",
    val userName: String = "",
    val userPriorities: String = ""
)

@Entity(tableName = "chat_messages")
data class ChatMessage(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val isUser: Boolean,
    val text: String,
    val imageBase64: String? = null,
    val imageUri: String? = null,
    val timestamp: Long = System.currentTimeMillis()
)
