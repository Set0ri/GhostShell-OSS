package com.example.tinyavatar

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.util.Log

class ScreenshotHelperActivity : Activity() {

    companion object {
        private const val REQUEST_CODE = 1337
        private const val REQUEST_ID = "capture_request"
        private data class Request(val id: String, val owner: TinyAvatar, val deliver: (MediaProjection?) -> Unit)
        private var pending: Request? = null

        // Keep the operation that requested consent. A late result must never
        // start a different mode or belong to a newly created service.
        fun request(service: TinyAvatar, deliver: (MediaProjection?) -> Unit): Boolean {
            if (pending != null) return false
            val request = Request(java.util.UUID.randomUUID().toString(), service, deliver)
            pending = request
            try {
                service.startActivity(Intent(service, ScreenshotHelperActivity::class.java).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION or Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS
                    putExtra(REQUEST_ID, request.id)
                })
            } catch (e: Exception) {
                pending = null
                Log.e("ScreenshotHelper", "Could not open the capture prompt", e)
                deliver(null)
            }
            return true
        }

        fun cancel(service: TinyAvatar) {
            if (pending?.owner === service) pending = null
        }
    }

    private fun takeRequest(): Request? {
        val request = pending ?: return null
        if (request.id != intent.getStringExtra(REQUEST_ID)) return null
        pending = null
        return request.takeIf { it.owner === TinyAvatar.instance }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        try {
            Log.d("ScreenshotHelper", "[DEBUG] onCreate - Creating screen capture intent...")
            val captureIntent = mpm.createScreenCaptureIntent()
            Log.d("ScreenshotHelper", "[DEBUG] onCreate - Starting Activity for result with code $REQUEST_CODE")
            startActivityForResult(captureIntent, REQUEST_CODE)
        } catch (e: Exception) {
            Log.e("ScreenshotHelper", "[ERROR] onCreate - Failed to start screen capture intent: ${e.message}", e)
            takeRequest()?.deliver?.invoke(null)
            finish()
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        Log.d("ScreenshotHelper", "[DEBUG] onActivityResult - requestCode: $requestCode, resultCode: $resultCode, hasData: ${data != null}")
        if (requestCode == REQUEST_CODE) {
            val request = takeRequest() ?: return finish()
            if (resultCode == RESULT_OK && data != null) {
                val service = request.owner
                val projection = if (service.promoteToMediaProjection()) {
                    runCatching {
                        val mgr = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                        mgr.getMediaProjection(resultCode, data)
                    }.getOrNull()
                } else null
                if (projection == null) {
                    TinyAvatarNotificationManager.demoteFromMediaProjection(service)
                }
                request.deliver(projection)
            } else {
                Log.w("ScreenshotHelper", "[WARNING] onActivityResult - Screen capture permission was denied, canceled, or intent data was null")
                request.deliver(null)
            }
            finish()
        }
    }
}
