package com.example.tinyavatar

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.ServiceInfo
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat

object TinyAvatarNotificationManager {
    private const val NOTIFICATION_ID = 2026
    private const val CHANNEL_ID = "ghostshell_service_channel"

    private fun getActiveCompanionName(context: Context): String {
        return try {
            val prefs = context.getSharedPreferences("companion_settings", Context.MODE_PRIVATE)
            val shellId = prefs.getString("selected_shell_id", "luffy_shimeji") ?: "luffy_shimeji"
            com.example.ui.components.CompanionShell.find(shellId).name
        } catch (_: Exception) {
            "Companion"
        }
    }

    fun promoteToForeground(
        service: TinyAvatar,
        microphone: Boolean = service.isVoiceContinuousSessionFlow.value,
        projection: Boolean = service.projectionForeground,
    ): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "GhostShell Desktop Service",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Keeps GhostShell active on your desktop screen"
            }
            val nm = service.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            nm.createNotificationChannel(channel)
        }

        return try {
            val notification = NotificationCompat.Builder(service, CHANNEL_ID)
                .setContentTitle("GhostShell Active")
                .setContentText(when {
                    microphone && projection -> "Listening and sharing your screen"
                    microphone -> "Listening for voice commands"
                    projection -> "Sharing your screen"
                    else -> "${getActiveCompanionName(service)} is currently exploring your desktop!"
                })
                .setSmallIcon(android.R.drawable.ic_menu_compass)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .build()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                var types = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
                } else 0
                if (microphone && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                }
                if (projection) types = types or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                service.startForeground(NOTIFICATION_ID, notification, types)
            } else {
                service.startForeground(NOTIFICATION_ID, notification)
            }
            service.projectionForeground = projection
            true
        } catch (e: Exception) {
            Log.e("TinyAvatar", "Could not update foreground service types", e)
            false
        }
    }

    fun demoteFromMediaProjection(service: TinyAvatar) {
        if (service.projectionForeground) promoteToForeground(service, projection = false)
    }
}
