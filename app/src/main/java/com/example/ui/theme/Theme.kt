package com.example.ui.theme

import android.app.Activity
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.core.view.WindowCompat
import com.example.ui.components.overlay.CompanionTheme

private val CosmicColorScheme = darkColorScheme(
    primary = RoyalPurple,
    onPrimary = SpaceBlack,
    primaryContainer = SolidCard,
    onPrimaryContainer = PrimaryText,
    secondary = ActiveGold,
    onSecondary = SpaceBlack,
    background = SpaceBlack,
    onBackground = PrimaryText,
    surface = GlassSurface,
    onSurface = PrimaryText,
    error = CozyRed
)

private val GoogleDarkColorScheme = darkColorScheme(
    primary = Color(0xFF8AB4F8),
    onPrimary = Color(0xFF202124),
    primaryContainer = Color(0xFF303134),
    onPrimaryContainer = Color(0xFFF1F3F4),
    secondary = Color(0xFF81C784),
    onSecondary = Color(0xFF202124),
    background = Color(0xFF1F1F1F),
    onBackground = Color(0xFFF1F3F4),
    surface = Color(0xFF2D2F31),
    onSurface = Color(0xFFF1F3F4),
    error = Color(0xFFF28B82)
)

private val GoogleLightColorScheme = lightColorScheme(
    primary = Color(0xFF1A73E8), // Google Blue
    onPrimary = Color.White,
    primaryContainer = Color(0xFFF1F3F4), // Google Light Gray
    onPrimaryContainer = Color(0xFF202124),
    secondary = Color(0xFF34A853), // Google Green
    onSecondary = Color.White,
    background = Color.White,
    onBackground = Color(0xFF202124),
    surface = Color.White,
    onSurface = Color(0xFF202124),
    error = Color(0xFFEA4335) // Google Red
)

@Composable
fun AvatarCompanionTheme(
    theme: CompanionTheme? = null,
    content: @Composable () -> Unit
) {
    val view = LocalView.current
    val context = LocalContext.current
    val companionTheme = theme ?: remember { CompanionTheme.load(context) }
    val isLight = companionTheme == CompanionTheme.GOOGLE_LIGHT

    val colorScheme = when (companionTheme) {
        CompanionTheme.GOOGLE_LIGHT -> GoogleLightColorScheme
        CompanionTheme.GOOGLE_DARK -> GoogleDarkColorScheme
        CompanionTheme.NEON_COSMOS -> CosmicColorScheme
    }

    if (!view.isInEditMode) {
        SideEffect {
            val viewContext = view.context
            var activity: Activity? = null
            var currentContext = viewContext
            while (currentContext is android.content.ContextWrapper) {
                if (currentContext is Activity) {
                    activity = currentContext
                    break
                }
                currentContext = currentContext.baseContext
            }
            if (activity != null) {
                val window = activity.window
                val barColor = if (isLight) Color.White else if (companionTheme == CompanionTheme.GOOGLE_DARK) Color(0xFF1F1F1F) else SpaceBlack
                window.statusBarColor = barColor.toArgb()
                window.navigationBarColor = barColor.toArgb()
                WindowCompat.getInsetsController(window, view).isAppearanceLightStatusBars = isLight
            }
        }
    }

    MaterialTheme(
        colorScheme = colorScheme,
        typography = Typography,
        content = content
    )
}
