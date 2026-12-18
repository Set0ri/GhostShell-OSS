package com.ghostnshell.overlay

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material3.Text
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.ui.GhostGlassPalette
import com.ghostnshell.ui.GhostLiquidGlassTheme
import com.ghostnshell.ui.GlassPillButton
import com.ghostnshell.ui.LiquidGlassCard

/**
 * Dedicated Liquid-Glass permission handoff activity for `SYSTEM_ALERT_WINDOW`
 * (`Settings.ACTION_MANAGE_OVERLAY_PERMISSION`).
 */
class PermissionRequestActivity : ComponentActivity() {

    private val settingsLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult(),
    ) {
        if (Settings.canDrawOverlays(this)) {
            startOverlayServiceSafe(this)
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (Settings.canDrawOverlays(this)) {
            startOverlayServiceSafe(this)
            finish()
            return
        }

        setContent {
            GhostLiquidGlassTheme {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(GhostGlassPalette.DeepSpace)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
                        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                            Text(
                                text = "Enable Floating Companion Overlay",
                                color = GhostGlassPalette.TextPrimary,
                                fontSize = 18.sp,
                                fontWeight = FontWeight.SemiBold,
                            )
                            Text(
                                text = "GhostNShell 2.0 uses Android's Display Over Other Apps permission to render smooth 60fps floating companions and Living Light shadows without interrupting your apps.",
                                color = GhostGlassPalette.TextSecondary,
                                fontSize = 13.5.sp,
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                GlassPillButton(
                                    text = "Grant Overlay Access",
                                    icon = Icons.Rounded.LockOpen,
                                    selected = true,
                                    onClick = { launchManageOverlaySettings() },
                                )
                                GlassPillButton(
                                    text = "Stay In-App Only",
                                    icon = Icons.Rounded.Layers,
                                    onClick = { finish() },
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    private fun launchManageOverlaySettings() {
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName"),
        )
        settingsLauncher.launch(intent)
    }

    companion object {
        fun launchOrStartOverlay(context: Context) {
            if (Settings.canDrawOverlays(context)) {
                startOverlayServiceSafe(context)
            } else {
                val reqIntent = Intent(context, PermissionRequestActivity::class.java).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(reqIntent)
            }
        }

        fun startOverlayServiceSafe(context: Context) {
            if (!Settings.canDrawOverlays(context)) return
            val svcIntent = Intent(context, GhostOverlayService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(svcIntent)
            } else {
                context.startService(svcIntent)
            }
        }
    }
}
