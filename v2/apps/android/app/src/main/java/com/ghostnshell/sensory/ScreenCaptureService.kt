package com.ghostnshell.sensory

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Binder
import android.os.Build

/** Bound only for the dashboard capture. No floating-window access is needed. */
class ScreenCaptureService : Service() {
    inner class CaptureBinder : Binder() {
        fun enterForeground() {
            val channel = "ghost_screen_capture"
            checkNotNull(getSystemService(NotificationManager::class.java)).createNotificationChannel(
                NotificationChannel(channel, "Screen capture", NotificationManager.IMPORTANCE_LOW)
            )
            val notification = Notification.Builder(this@ScreenCaptureService, channel)
                .setContentTitle("GhostShell is capturing your screen")
                .setSmallIcon(android.R.drawable.ic_menu_camera)
                .build()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(2002, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
            } else {
                startForeground(2002, notification)
            }
        }
    }

    override fun onBind(intent: Intent) = CaptureBinder()

    override fun onUnbind(intent: Intent): Boolean {
        stopForeground(STOP_FOREGROUND_REMOVE)
        return false
    }
}
