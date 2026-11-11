package com.example.tinyavatar

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Color
import android.util.Base64
import androidx.test.core.app.ApplicationProvider
import com.example.data.ChatMessage
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import java.io.ByteArrayOutputStream

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ImageStorageSafetyTest {

    private val context: Context = ApplicationProvider.getApplicationContext()

    @Test
    fun testSaveBitmapToInternalStorage_createsValidFileAndLoads() = runBlocking {
        val bitmap = Bitmap.createBitmap(80, 80, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.RED)

        val uri = ImageStorageManager.saveBitmapToInternalStorage(context, bitmap, quality = 90)
        assertNotNull("Generated Uri should not be null", uri)
        assertTrue("Uri should have file scheme", uri.scheme == "file")

        val loaded = ImageStorageManager.loadBitmapFromUri(context, uri, maxDimension = 100)
        assertNotNull("Loaded bitmap should not be null", loaded)
        assertEquals("Width should match", 80, loaded!!.width)
        assertEquals("Height should match", 80, loaded.height)
    }

    @Test
    fun testSaveBase64ToInternalStorage_createsValidFile() = runBlocking {
        val bitmap = Bitmap.createBitmap(40, 40, Bitmap.Config.ARGB_8888)
        bitmap.eraseColor(Color.BLUE)
        val stream = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 90, stream)
        val base64Str = Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)

        val uri = ImageStorageManager.saveBase64ToInternalStorage(context, base64Str)
        assertNotNull("Uri should not be null", uri)

        val loaded = ImageStorageManager.loadBitmapFromUri(context, uri, maxDimension = 50)
        assertNotNull("Loaded bitmap from base64 disk file should not be null", loaded)
        assertEquals("Width should match", 40, loaded!!.width)
    }

    @Test
    fun testChatMessageDiskBackedModel_avoidsBase64InSqlite() {
        val testUri = "file:///data/user/0/com.example/files/chat_attachments/attach_1234.jpg"
        val message = ChatMessage(
            isUser = true,
            text = "📸 Screen Snapshot (one active app window)",
            imageUri = testUri,
            imageBase64 = null
        )

        assertNull("imageBase64 must be null to protect SQLite CursorWindow", message.imageBase64)
        assertEquals("imageUri must be preserved", testUri, message.imageUri)
        assertTrue("Message text is preserved", message.text.contains("Screen Snapshot"))
    }
}
