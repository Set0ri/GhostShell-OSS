package com.example

import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Scaffold
import androidx.compose.ui.Modifier
import androidx.lifecycle.lifecycleScope
import com.example.data.CompanionDatabase
import com.example.data.CompanionRepository
import com.example.ui.screens.DashboardScreen
import com.example.ui.theme.AvatarCompanionTheme
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    private lateinit var database: CompanionDatabase
    private lateinit var repository: CompanionRepository

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        
        // Initialize global CrashHandler first
        CrashHandler.init(this)
        val lastCrash = CrashHandler.getLastCrash(this)
        if (lastCrash != null) {
            Log.e("MainActivity", "=== PREVIOUS UNCAUGHT CRASH DETECTED ===\n$lastCrash")
        }

        // Enable EdgeToEdge support for a sleek, modern screen aesthetic
        enableEdgeToEdge()

        // Setup Database & Repository
        database = CompanionDatabase.getDatabase(this)
        repository = CompanionRepository(database.companionDao())

        // Prepopulate standard items and verify database state on startup
        lifecycleScope.launch {
            try {
                repository.prepopulateDatabaseAndCheck()
                Log.d("MainActivity", "Successfully initialized and populated database.")
            } catch (e: Exception) {
                Log.e("MainActivity", "Error populating database lists: ${e.message}")
            }
        }

        setContent {
            AvatarCompanionTheme {
                Scaffold(
                    modifier = Modifier.fillMaxSize()
                ) { innerPadding ->
                    val targetPanel = intent?.getStringExtra("target_panel") ?: "HOME"
                    DashboardScreen(
                        repository = repository,
                        initialPanel = targetPanel,
                        modifier = Modifier.fillMaxSize()
                    )
                }
            }
        }
    }
}
