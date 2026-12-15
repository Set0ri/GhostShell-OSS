package com.example.ui.components.icons

import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import com.ghostnshell.motion.shellIconMotion

@Composable
internal fun Modifier.interactiveIcon(name: String, color: Color, source: InteractionSource? = null, live: Boolean = false): Modifier {
    val path = if (name == "tray_talk" || name == "tray_vision") {
        GhostShellFilledIcons.rawPaths(name).firstOrNull()
    } else null
    return shellIconMotion(name, color, source, path, live)
}
