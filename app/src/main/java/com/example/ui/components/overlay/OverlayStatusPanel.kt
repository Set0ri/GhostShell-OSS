package com.example.ui.components.overlay

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.CompanionProfile
import com.example.tinyavatar.TinyAvatarTelemetry
import com.example.ui.components.icons.CompanionVectorIcon

@Composable
fun OverlayStatusPanel(
    profile: CompanionProfile,
    modifier: Modifier = Modifier,
    theme: CompanionTheme = CompanionTheme.GOOGLE_DARK
) {
    val telemetry by TinyAvatarTelemetry.liveData.collectAsState()

    Card(
        modifier = modifier
            .padding(bottom = 10.dp)
            .width(240.dp),
        colors = CardDefaults.cardColors(containerColor = theme.panelBg)
    ) {
        Column(modifier = Modifier.padding(16.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                CompanionVectorIcon(
                    name = "telemetry",
                    color = theme.accentColor,
                    size = 14.dp
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    "${profile.name} Diagnostics",
                    fontWeight = FontWeight.Black,
                    color = theme.accentColor,
                    fontSize = 14.sp
                )
            }
            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Companion Name", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(profile.name, color = theme.panelTextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Active Theme", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(theme.displayName.split(" ")[0], color = theme.panelTextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Active Behavior", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(telemetry.activeBehavior, color = theme.panelTextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Black)
            }
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Coordinates", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text("X: ${telemetry.x}, Y: ${telemetry.y}", color = theme.accentColor, fontSize = 11.sp, fontWeight = FontWeight.Black)
            }
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Surface Contact", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text(telemetry.contactSurface, color = theme.panelTextPrimary, fontSize = 11.sp, fontWeight = FontWeight.Black)
            }
            Spacer(modifier = Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text("Physics FPS", color = theme.panelTextSecondary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text("${telemetry.physicsFps} Hz", color = theme.accentColor, fontSize = 11.sp, fontWeight = FontWeight.Black)
            }
        }
    }
}
