package com.example.tinyavatar

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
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

    fun promoteToForeground(service: Service) {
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

        try {
            val notification = NotificationCompat.Builder(service, CHANNEL_ID)
                .setContentTitle("GhostShell Active")
                .setContentText("${getActiveCompanionName(service)} is currently exploring your desktop!")
                .setSmallIcon(android.R.drawable.ic_menu_compass)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setCategory(NotificationCompat.CATEGORY_SERVICE)
                .build()

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                service.startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                )
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                service.startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                )
            } else {
                service.startForeground(NOTIFICATION_ID, notification)
            }
            Log.i("TinyAvatar", "[SUCCESS] promoteToForeground - Service promoted successfully to foreground (dataSync | microphone)")
        } catch (e: Exception) {
            Log.e("TinyAvatar", "[ERROR] promoteToForeground - Failed to promote service to foreground: ${e.message}", e)
        }
    }

    fun promoteToMediaProjection(service: Service) {
        Log.d("TinyAvatar", "[DEBUG] promoteToMediaProjection called")
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val notification = NotificationCompat.Builder(service, CHANNEL_ID)
                    .setContentTitle("GhostShell Active")
                    .setContentText("${getActiveCompanionName(service)} is observing screen to assist you!")
                    .setSmallIcon(android.R.drawable.ic_menu_compass)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setCategory(NotificationCompat.CATEGORY_SERVICE)
                    .build()
                val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC or
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                } else {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION or ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                }
                service.startForeground(
                    NOTIFICATION_ID,
                    notification,
                    type
                )
                Log.i("TinyAvatar", "[SUCCESS] promoteToMediaProjection - Foreground service promoted successfully (mediaProjection | dataSync | microphone)")
            } catch (e: Exception) {
                Log.e("TinyAvatar", "[ERROR] promoteToMediaProjection - Failed to promote to media projection: ${e.message}", e)
            }
        }
    }

    fun demoteFromMediaProjection(service: Service) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                val notification = NotificationCompat.Builder(service, CHANNEL_ID)
                    .setContentTitle("GhostShell Active")
                    .setContentText("${getActiveCompanionName(service)} is currently exploring your desktop!")
                    .setSmallIcon(android.R.drawable.ic_menu_compass)
                    .setPriority(NotificationCompat.PRIORITY_LOW)
                    .setCategory(NotificationCompat.CATEGORY_SERVICE)
                    .build()
                val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC or ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
                } else {
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                }
                service.startForeground(
                    NOTIFICATION_ID,
                    notification,
                    type
                )
                Log.i("TinyAvatar", "[SUCCESS] demoteFromMediaProjection - Demoted back to dataSync | microphone service type")
            } catch (e: Exception) {
                Log.e("TinyAvatar", "[ERROR] demoteFromMediaProjection - Failed to demote back to dataSync: ${e.message}", e)
            }
        }
    }
}
