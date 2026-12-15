package com.example.tinyavatar

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.util.Log
import androidx.activity.ComponentActivity
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class ImagePickerHelperActivity : ComponentActivity() {

    companion object {
        private const val TAG = "ImagePickerHelper"
        var onImageResult: ((AttachmentState) -> Unit)? = null
    }

    private val pickMedia = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) {
            Log.d(TAG, "[PICKER] Selected URI: $uri. Processing on background thread...")
            lifecycleScope.launch {
                val state = ImageAttachmentManager.processUri(this@ImagePickerHelperActivity, uri)
                onImageResult?.invoke(state)
                finish()
            }
        } else {
            Log.d(TAG, "[PICKER] No media selected")
            onImageResult?.invoke(AttachmentState.Idle)
            finish()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return
        @Suppress("DEPRECATION")
        overridePendingTransition(0, 0)
        try {
            pickMedia.launch(
                PickVisualMediaRequest(
                    ActivityResultContracts.PickVisualMedia.ImageOnly
                )
            )
        } catch (e: Exception) {
            Log.e(TAG, "Failed to launch PickVisualMedia, trying GetContent fallback", e)
            try {
                // Fallback to standard ACTION_GET_CONTENT
                val intent = Intent(Intent.ACTION_GET_CONTENT).apply {
                    type = "image/*"
                }
                startActivityForResult(intent, 2001)
            } catch (ex: Exception) {
                Log.e(TAG, "Failed standard fallback picker", ex)
                onImageResult?.invoke(AttachmentState.Error("Media picker could not be initialized on this device.", ex))
                finish()
            }
        }
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == 2001) {
            val uri = data?.data
            if (uri != null) {
                Log.d(TAG, "[PICKER_FALLBACK] Selected URI: $uri. Processing on background thread...")
                lifecycleScope.launch {
                    val state = ImageAttachmentManager.processUri(this@ImagePickerHelperActivity, uri)
                    onImageResult?.invoke(state)
                    finish()
                }
            } else {
                Log.d(TAG, "[PICKER_FALLBACK] No media selected")
                onImageResult?.invoke(AttachmentState.Idle)
                finish()
            }
        }
    }
}
