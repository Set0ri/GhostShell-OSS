package com.ghostnshell.mobile

import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.AtomicFile
import java.io.File
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** Only ciphertext leaves memory. Each provider is authenticated separately. */
class ProviderKeys(private val directory: File) {
    private fun file(provider: String): AtomicFile {
        require(provider.matches(Regex("[a-z]+")))
        return AtomicFile(File(directory, "provider-$provider.bin"))
    }

    private fun key(): SecretKey {
        val alias = "ghostshell.providers.v1"
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        return store.getKey(alias, null) as? SecretKey ?: KeyGenerator.getInstance("AES", "AndroidKeyStore").run {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
            generateKey()
        }
    }

    fun read(provider: String): String? {
        val storage = file(provider)
        if (!storage.baseFile.exists()) return null
        val payload = storage.readFully()
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, payload, 0, 12))
        cipher.updateAAD(provider.toByteArray())
        return String(cipher.doFinal(payload, 12, payload.size - 12), Charsets.UTF_8)
    }

    fun save(provider: String, value: String) {
        val storage = file(provider)
        if (value.isBlank()) {
            storage.delete()
            check(!storage.baseFile.exists())
            return
        }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, key())
        cipher.updateAAD(provider.toByteArray())
        val encrypted = cipher.iv + cipher.doFinal(value.trim().toByteArray())
        val stream = storage.startWrite()
        try {
            stream.write(encrypted)
            storage.finishWrite(stream)
        } catch (e: Exception) {
            storage.failWrite(stream)
            throw e
        }
    }
}
