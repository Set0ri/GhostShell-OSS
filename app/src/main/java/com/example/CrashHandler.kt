package com.example

import android.content.Context
import android.util.Log
import java.io.PrintWriter
import java.io.StringWriter

object CrashHandler {
    private const val PREFS_NAME = "aria_crash_prefs"
    private const val KEY_LAST_CRASH = "last_crash_trace"

    fun init(context: Context) {
        val appContext = context.applicationContext
        val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
        
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            try {
                val writer = StringWriter()
                throwable.printStackTrace(PrintWriter(writer))
                val stackTrace = writer.toString()
                
                Log.e("ARIA_CRASH", "UNCAUGHT EXCEPTION IN THREAD ${thread.name}:", throwable)
                
                // Save crash trace in SharedPreferences
                appContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
                    .edit()
                    .putString(KEY_LAST_CRASH, "Thread: ${thread.name}\n\nException: ${throwable.javaClass.name}\nMessage: ${throwable.message}\n\nStacktrace:\n$stackTrace")
                    .commit() // Commit synchronously to ensure it's written before process dies
            } catch (e: Exception) {
                Log.e("ARIA_CRASH", "Failed to save crash log", e)
            } finally {
                defaultHandler?.uncaughtException(thread, throwable)
            }
        }
    }

    fun getLastCrash(context: Context): String? {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_LAST_CRASH, null)
    }

    fun clearLastCrash(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_LAST_CRASH)
            .apply()
    }
}
