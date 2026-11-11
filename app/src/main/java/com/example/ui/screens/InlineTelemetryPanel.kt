package com.example.ui.screens

import android.content.Context
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.tinyavatar.TinyAvatarTelemetry
import com.example.ui.components.icons.CompanionVectorIcon
import com.example.ui.components.overlay.CompanionTheme
import com.example.ui.theme.EnergyGreen
import com.example.ui.theme.WarningOrange

@Composable
fun InlineTelemetryPanel(
    theme: CompanionTheme,
    showDevHud: Boolean,
    onShowDevHudChange: (Boolean) -> Unit,
    isDocked: Boolean,
    onDockedChange: (Boolean) -> Unit,
    physicsFps: Int,
    onPhysicsFpsChange: (Int) -> Unit,
    activeShellId: String = "luffy_shimeji"
) {
    val telemetry by TinyAvatarTelemetry.liveData.collectAsState()
    val activeShell = remember(activeShellId) {
        com.example.ui.components.CompanionShell.find(activeShellId)
    }

    Card(
        modifier = Modifier.fillMaxSize(),
        colors = CardDefaults.cardColors(containerColor = theme.panelBg)
    ) {
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            // 1. Title Row with Dev HUD Toggle
            item {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        CompanionVectorIcon(name = "telemetry", color = theme.accentColor, size = 18.dp)
                        Text(
                            text = "LIVE DIAGNOSTICS & CONTROLS",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Black,
                            color = theme.accentColor
                        )
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(
                                if (showDevHud) theme.accentColor.copy(alpha = 0.15f)
                                else if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.05f)
                                else Color.White.copy(alpha = 0.05f)
                            )
                            .clickable { onShowDevHudChange(!showDevHud) }
                            .padding(horizontal = 8.dp, vertical = 4.dp)
                    ) {
                        Text("Dev HUD", color = theme.panelTextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(if (showDevHud) EnergyGreen else Color.Gray)
                        )
                    }
                }
            }

            // 2. Explanatory Subtitle
            item {
                Text(
                    text = "Observe realtime Shell telemetry parameters and manage floating physical behaviors.",
                    fontSize = 11.sp,
                    color = theme.panelTextSecondary,
                    lineHeight = 15.sp
                )
            }

            // Active Shell Card
            item {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(8.dp))
                        .background(activeShell.accentColor.copy(alpha = 0.12f))
                        .padding(10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(activeShell.accentColor.copy(alpha = 0.2f)),
                        contentAlignment = Alignment.Center
                    ) {
                        CompanionVectorIcon(
                            name = if (activeShell.type == com.example.ui.components.ShellType.SPRITE_SHEET) "settings" else "telemetry",
                            color = activeShell.accentColor,
                            size = 18.dp
                        )
                    }
                    Spacer(modifier = Modifier.width(10.dp))
                    Column {
                        Text(
                            text = "ACTIVE COMPANION SHELL",
                            color = activeShell.accentColor,
                            fontSize = 9.sp,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.5.sp
                        )
                        Text(
                            text = activeShell.name,
                            color = theme.panelTextPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Engine Type: ${activeShell.type.name} • ${activeShell.description}",
                            color = theme.panelTextSecondary,
                            fontSize = 9.5.sp,
                            lineHeight = 13.sp
                        )
                    }
                }
            }

            // 3. Telemetry Parameter Cards Grid (Section 1)
            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TelemetryStatCard(
                        title = "Coordinates",
                        value = "X: ${telemetry.x} | Y: ${telemetry.y}",
                        accentColor = theme.accentColor,
                        theme = theme,
                        iconName = "target",
                        modifier = Modifier.weight(1f)
                    )
                    TelemetryStatCard(
                        title = "Contact Surface",
                        value = telemetry.contactSurface,
                        accentColor = EnergyGreen,
                        theme = theme,
                        iconName = "cpu",
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TelemetryStatCard(
                        title = "Active Behavior",
                        value = telemetry.activeBehavior,
                        accentColor = WarningOrange,
                        theme = theme,
                        iconName = "testing",
                        modifier = Modifier.weight(1f)
                    )
                    TelemetryStatCard(
                        title = "Physics Loop",
                        value = "${telemetry.physicsFps} Hz",
                        accentColor = theme.accentColor,
                        theme = theme,
                        iconName = "fps",
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            item {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TelemetryStatCard(
                        title = "Heading Vector",
                        value = if (telemetry.walkingDirection == 1) "Right (+X)" else "Left (-X)",
                        accentColor = theme.accentColor,
                        theme = theme,
                        iconName = "deploy",
                        modifier = Modifier.weight(1f)
                    )
                    TelemetryStatCard(
                        title = "Rotation Angle",
                        value = "${telemetry.rotationDegrees}°",
                        accentColor = theme.accentColor,
                        theme = theme,
                        iconName = "settings",
                        modifier = Modifier.weight(1f)
                    )
                }
            }

            // Divider Section with simple negative space, no harsh lines
            item {
                Spacer(modifier = Modifier.height(6.dp))
            }

            // 4. Desktop Floating Configuration Section (Section 2)
            item {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.02f)
                            else Color.White.copy(alpha = 0.03f)
                        )
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        "DESKTOP FLOATING CONFIGURATION",
                        fontSize = 9.sp,
                        color = theme.panelTextSecondary,
                        fontWeight = FontWeight.Black,
                        letterSpacing = 0.5.sp
                    )

                    // Dock vs Auto Row Switcher (Liquid Glass Pills, no outlines/borders)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(8.dp))
                            .background(
                                if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.04f)
                                else Color.White.copy(alpha = 0.05f)
                            )
                            .padding(4.dp)
                    ) {
                        // Auto Mode Button
                        val autoBg = if (!isDocked) theme.accentColor.copy(alpha = 0.20f) else Color.Transparent
                        val autoTextColor = if (!isDocked) theme.accentColor else theme.panelTextSecondary
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(6.dp))
                                .background(autoBg)
                                .clickable { onDockedChange(false) }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "AUTO PHYSICS",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Black,
                                color = autoTextColor
                            )
                        }

                        // Docked Mode Button
                        val dockedBg = if (isDocked) theme.accentColor.copy(alpha = 0.20f) else Color.Transparent
                        val dockedTextColor = if (isDocked) theme.accentColor else theme.panelTextSecondary
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(6.dp))
                                .background(dockedBg)
                                .clickable { onDockedChange(true) }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                "DOCKED IN PLACE",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Black,
                                color = dockedTextColor
                            )
                        }
                    }

                    // Physics update speed Hz selector (No outlines/borders, soft pills)
                    Text(
                        "PHYSICS LOOP REFRESH FREQUENCY",
                        fontSize = 9.sp,
                        color = theme.panelTextSecondary,
                        fontWeight = FontWeight.Black,
                        letterSpacing = 0.5.sp
                    )

                    val fpsOptions = listOf(5, 12, 24, 30)
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        fpsOptions.forEach { fpsVal ->
                            val isSelected = physicsFps == fpsVal
                            val bg = if (isSelected) theme.accentColor.copy(alpha = 0.20f)
                                     else if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.03f)
                                     else Color.White.copy(alpha = 0.04f)
                            val textColor = if (isSelected) theme.accentColor else theme.panelTextSecondary

                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(bg)
                                    .clickable { onPhysicsFpsChange(fpsVal) }
                                    .padding(vertical = 8.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    "${fpsVal}Hz",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Black,
                                    color = textColor
                                )
                            }
                        }
                    }

                    // Information Caption
                    Text(
                        text = if (isDocked) {
                            "Docked Mode: Bypasses the wandering logic. Drag and anchor the Shell anywhere on the workspace surface grid."
                        } else {
                            "Auto Physics: Active gravity vectors are fully enabled. Shell crawls, rolls, falls, and roams your workspace boundaries."
                        },
                        fontSize = 9.5.sp,
                        color = theme.panelTextSecondary,
                        lineHeight = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }

            // 5. 30 Seconds Telemetry History Log Section
            item {
                val history by TinyAvatarTelemetry.historyData.collectAsState()
                val context = androidx.compose.ui.platform.LocalContext.current

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(
                            if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.02f)
                            else Color.White.copy(alpha = 0.03f)
                        )
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "30 SECONDS SPATIOTEMPORAL LOG",
                            fontSize = 9.sp,
                            color = theme.panelTextSecondary,
                            fontWeight = FontWeight.Black,
                            letterSpacing = 0.5.sp
                        )

                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            // Reset Timer Button
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.05f) else Color.White.copy(alpha = 0.08f))
                                    .clickable {
                                        TinyAvatarTelemetry.resetTimer()
                                    }
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Text("RESET", color = theme.panelTextPrimary, fontSize = 9.sp, fontWeight = FontWeight.Bold)
                            }

                            // Copy Logs Button
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .background(theme.accentColor.copy(alpha = 0.15f))
                                    .clickable {
                                        val logString = history.joinToString("\n") { entry ->
                                            String.format(
                                                java.util.Locale.US,
                                                "[Time: %.2fs] Mascot: (%d, %d) | Window: (%d, %d) | Comp: (%d, %d) | Dragging: %b | Action: %s",
                                                entry.relativeSec, entry.mascotX, entry.mascotY, entry.windowX, entry.windowY, entry.compX, entry.compY, entry.isDragging, entry.action
                                            )
                                        }
                                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                                        val clip = android.content.ClipData.newPlainText("Telemetry History Log", logString)
                                        clipboard.setPrimaryClip(clip)
                                        android.widget.Toast.makeText(context, "Copied ${history.size} lines to clipboard! 📋", android.widget.Toast.LENGTH_SHORT).show()
                                    }
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Text("COPY LOGS", color = theme.accentColor, fontSize = 9.sp, fontWeight = FontWeight.ExtraBold)
                            }
                        }
                    }

                    // Log Terminal Box
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(180.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(
                                if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.05f)
                                else Color.Black.copy(alpha = 0.4f)
                            )
                            .padding(8.dp)
                    ) {
                        if (history.isEmpty()) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    "No telemetry logs recorded yet. Drag the companion to begin capturing spatiotemporal coordinate states.",
                                    color = theme.panelTextSecondary,
                                    fontSize = 10.sp,
                                    textAlign = TextAlign.Center,
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                            }
                        } else {
                            LazyColumn(
                                modifier = Modifier.fillMaxSize(),
                                verticalArrangement = Arrangement.spacedBy(4.dp),
                                reverseLayout = true // Show latest logs at the bottom
                            ) {
                                items(history.reversed()) { entry ->
                                    Text(
                                        text = String.format(
                                            java.util.Locale.US,
                                            "t=%.2fs | Mascot:(%d,%d) | Win:(%d,%d) | Comp:(%d,%d) | Drag:%b | %s",
                                            entry.relativeSec, entry.mascotX, entry.mascotY, entry.windowX, entry.windowY, entry.compX, entry.compY, entry.isDragging, entry.action
                                        ),
                                        color = if (entry.isDragging) EnergyGreen else theme.panelTextPrimary,
                                        fontSize = 9.5.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = if (entry.isDragging) FontWeight.Bold else FontWeight.Normal
                                    )
                                }
                            }
                        }
                    }

                    Text(
                        text = "This live terminal captures precise physics coordinates. Green records denote active drag-and-drop frames. Tap 'COPY LOGS' to export data.",
                        fontSize = 9.sp,
                        color = theme.panelTextSecondary,
                        lineHeight = 12.sp
                    )
                }
            }
        }
    }
}

@Composable
fun TelemetryStatCard(
    title: String,
    value: String,
    accentColor: Color,
    theme: CompanionTheme,
    iconName: String? = null,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(8.dp))
            .background(if (theme == CompanionTheme.GOOGLE_LIGHT) Color.Black.copy(alpha = 0.04f) else Color.White.copy(alpha = 0.05f))
            .padding(vertical = 10.dp, horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .width(3.dp)
                .height(26.dp)
                .clip(RoundedCornerShape(1.5.dp))
                .background(accentColor)
        )
        Spacer(modifier = Modifier.width(8.dp))

        if (iconName != null) {
            CompanionVectorIcon(
                name = iconName,
                color = accentColor.copy(alpha = 0.85f),
                size = 18.dp
            )
            Spacer(modifier = Modifier.width(8.dp))
        }

        Column {
            Text(
                text = title.uppercase(),
                color = theme.panelTextSecondary.copy(alpha = 0.7f),
                fontSize = 9.sp,
                fontWeight = FontWeight.Black,
                letterSpacing = 0.5.sp
            )
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = value,
                color = theme.panelTextPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
                maxLines = 1,
                overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis
            )
        }
    }
}
