package com.example.tinyavatar

import android.app.Activity
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle

class PermissionRequestActivity : Activity() {

    companion object {
        private const val REQUEST_CODE = 444
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState != null) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                TinyAvatar.instance?.onVoicePermissionResult(true)
                finish()
                return
            }
            requestPermissions(arrayOf(android.Manifest.permission.RECORD_AUDIO), REQUEST_CODE)
        } else {
            TinyAvatar.instance?.onVoicePermissionResult(true)
            finish()
        }
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_CODE) {
            val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
            TinyAvatar.instance?.onVoicePermissionResult(granted)
            finish()
        }
    }
}
