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
        var onPermissionResult: ((MediaProjection?) -> Unit)? = null
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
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
            onPermissionResult?.invoke(null)
            finish()
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        Log.d("ScreenshotHelper", "[DEBUG] onActivityResult - requestCode: $requestCode, resultCode: $resultCode, hasData: ${data != null}")
        if (requestCode == REQUEST_CODE) {
            if (resultCode == RESULT_OK && data != null) {
                // Critical Android 14+ requirement: Promote the active service to FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                // AFTER user consent is given but BEFORE we invoke getMediaProjection().
                try {
                    Log.d("ScreenshotHelper", "[DEBUG] onActivityResult - Promoting TinyAvatar service to media projection type")
                    TinyAvatar.instance?.promoteToMediaProjection()
                } catch (e: Exception) {
                    Log.e("ScreenshotHelper", "[ERROR] onActivityResult - Failed to promote TinyAvatar service: ${e.message}", e)
                }

                val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                try {
                    Log.d("ScreenshotHelper", "[DEBUG] onActivityResult - Attempting to retrieve MediaProjection from manager")
                    val projection = mpm.getMediaProjection(resultCode, data)
                    if (projection != null) {
                        Log.i("ScreenshotHelper", "[SUCCESS] onActivityResult - Successfully obtained MediaProjection: $projection")
                        onPermissionResult?.invoke(projection)
                    } else {
                        Log.e("ScreenshotHelper", "[ERROR] onActivityResult - MediaProjection retrieved is NULL even though result was OK")
                        onPermissionResult?.invoke(null)
                    }
                } catch (e: Exception) {
                    Log.e("ScreenshotHelper", "[ERROR] onActivityResult - Exception while obtaining MediaProjection: ${e.message}", e)
                    onPermissionResult?.invoke(null)
                }
            } else {
                Log.w("ScreenshotHelper", "[WARNING] onActivityResult - Screen capture permission was denied, canceled, or intent data was null")
                onPermissionResult?.invoke(null)
            }
            finish()
        }
    }
}
