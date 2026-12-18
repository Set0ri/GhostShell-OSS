package com.ghostnshell

import android.os.Handler
import android.os.Looper
import com.ghostnshell.engine.JsonCodec
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.obj
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import com.ghostnshell.mobile.ProviderKeys
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.min

/**
 * Exact 64-byte cache-line-aligned mirror of Rust `CompanionStateSnapshot` (`snapshot.rs`).
 */
data class CompanionSnapshot(
    val companionId: Int,
    val x: Float,
    val y: Float,
    val vx: Float,
    val vy: Float,
    val scaleX: Float,
    val scaleY: Float,
    val rotation: Float,
    val stateFlags: Int,
    val locomotionState: Int,
    val facingLeft: Boolean,
    val isDragging: Boolean,
    val isGrounded: Boolean,
    val isClimbing: Boolean,
    val currentActionId: Int,
    val currentFrame: Int,
    val totalFrames: Int,
    val screenWidth: Int,
    val screenHeight: Int,
    val auraIntensity: Float,
    val contactShadowY: Float,
    val contactShadowOpacity: Float,
)

/** All installed applications share one native session and its snapshot buffer. */
object NativeEngine {
    const val SNAPSHOT_STRIDE_BYTES: Int = 64

    @Volatile
    var isJniLoaded: Boolean = try {
        System.loadLibrary("ghostnshell_ffi")
        true
    } catch (_: Throwable) {
        false
    }
        private set

    internal fun loadNativeLibraryFromPath(libFile: File): Boolean {
        if (!libFile.isFile) return false
        return try {
            System.load(libFile.absolutePath)
            isJniLoaded = true
            true
        } catch (_: Throwable) {
            false
        }
    }

    @Volatile
    internal var fixtureFactory: ((Int, Int, File?, Boolean) -> EngineFixture)? = null
    private val nextFixture = AtomicLong(0)
    internal val fixtures = ConcurrentHashMap<Long, EngineFixture>()
    private val nativeBuffers = ConcurrentHashMap<Long, ByteBuffer>()
    private val bufferHandles = ConcurrentHashMap<Int, Long>()
    private val rpcCounter = AtomicLong(1L)

    @Volatile
    private var sharedHandle: Long = 0L

    @Volatile
    private var directBuffer: ByteBuffer? = null

    internal fun useNative(handle: Long): Boolean =
        isJniLoaded && !fixtures.containsKey(handle)

    @JvmStatic external fun nativeCreate(width: Int, height: Int): Long
    @JvmStatic external fun nativeCreateWithDir(width: Int, height: Int, dataDir: String): Long
    @JvmStatic external fun nativeDestroy(handle: Long)
    @JvmStatic external fun nativeBeginSnapshotRead(handle: Long): Int
    @JvmStatic external fun nativeEndSnapshotRead(handle: Long)
    @JvmStatic external fun nativeTick(handle: Long, dt: Float)
    @JvmStatic external fun nativeGetDirectBuffer(handle: Long): ByteBuffer?
    @JvmStatic external fun nativeSpawnCompanion(handle: Long, id: Int, x: Float, y: Float)
    @JvmStatic external fun nativeSpawnCompanionWithShell(handle: Long, id: Int, x: Float, y: Float, shellId: String)
    @JvmStatic external fun nativeSpawnItem(handle: Long, id: Int, itemType: Int, x: Float, y: Float)
    @JvmStatic external fun nativeHandleDrag(handle: Long, id: Int, x: Float, y: Float)
    @JvmStatic external fun nativeReleaseDrag(handle: Long, id: Int, vx: Float, vy: Float)
    @JvmStatic external fun nativeSetPerformanceMode(handle: Long, mode: Int)
    @JvmStatic external fun nativeWallJumpOff(handle: Long, id: Int, pushInwardSpeed: Float, upwardImpulse: Float)
    @JvmStatic external fun nativeExecuteRpc(handle: Long, rpcJson: String): String
    @JvmStatic external fun nativeSetAction(handle: Long, id: Int, actionName: String): Boolean
    @JvmStatic external fun nativeUserGrabStart(handle: Long, id: Int, currentTime: Double)
    @JvmStatic external fun nativeUserGrabEnd(handle: Long, id: Int)

    @Synchronized
    fun ensureSharedHandle(
        dataDir: File? = null,
        width: Int = 1080,
        height: Int = 2200,
        spawnDefaults: Boolean = true,
    ): Long {
        if (sharedHandle != 0L && (fixtures.containsKey(sharedHandle) || isJniLoaded)) {
            return sharedHandle
        }
        // Both hosts restore the saved lineup first. A fresh phone starts in Solo.
        val handle = create(width, height, dataDir, spawnDefaults = false)
        if (spawnDefaults && executeRpcMap(handle, "engine.get_world_state").arr("companions")?.isEmpty() == true) {
            executeRpcMap(handle, "engine.spawn_companion", mapOf("shell_id" to "ghostshell"))
        }
        if (dataDir != null) {
            val vault = ProviderKeys(dataDir)
            for (provider in listOf("gemini", "openrouter", "chatgpt", "claude")) {
                val key = runCatching { vault.read(provider) }.getOrNull() ?: continue
                executeRpcMap(handle, "ai.set_key", mapOf("provider" to provider, "key" to key, "restore_only" to true))
            }
        }
        sharedHandle = handle
        return handle
    }

    fun getSharedHandleOrNull(): Long = sharedHandle

    fun create(
        width: Int = 1080,
        height: Int = 2200,
        dataDir: File? = null,
        spawnDefaults: Boolean = false,
    ): Long {
        fixtureFactory?.let { factory ->
            val id = nextFixture.decrementAndGet()
            fixtures[id] = factory(width, height, dataDir, spawnDefaults)
            return id
        }
        check(isJniLoaded) { "Missing GhostShell Rust library for this device" }
        val handle = nativeCreateWithDir(width, height, dataDir?.absolutePath ?: "")
        check(handle != 0L) { "Could not initialize the GhostShell Rust session" }
        if (spawnDefaults) {
            executeRpcMap(handle, "engine.spawn_companion", mapOf("shell_id" to "ghostshell"))
            executeRpcMap(handle, "engine.spawn_companion", mapOf("shell_id" to "antigravity"))
        }
        return handle
    }

    fun destroy(handle: Long) {
        if (handle == 0L) return
        val removed = fixtures.remove(handle)
        if (removed != null) {
            removed.saveState()
        } else if (useNative(handle)) {
            check(Looper.myLooper() == Looper.getMainLooper()) {
                "NativeEngine.destroy must be called exclusively from Main Looper"
            }
            nativeBuffers.remove(handle)?.let { bufferHandles.remove(System.identityHashCode(it)) }
            runCatching { nativeDestroy(handle) }
        }
        if (sharedHandle == handle) {
            sharedHandle = 0L
            directBuffer = null
        }
    }

    fun tick(handle: Long, dt: Float) {
        val rt = fixtures[handle]
        if (rt != null) rt.tick(dt)
        else if (useNative(handle)) runCatching { nativeTick(handle, dt) }
    }

    fun getDirectBuffer(handle: Long): ByteBuffer? {
        val rt = fixtures[handle]
        if (rt != null) return rt.snapshot
        if (!useNative(handle)) return null
        nativeBuffers[handle]?.let { return it }
        val buf = runCatching { nativeGetDirectBuffer(handle) }.getOrNull() ?: return null
        buf.order(ByteOrder.nativeOrder())
        nativeBuffers[handle] = buf
        bufferHandles[System.identityHashCode(buf)] = handle
        return buf
    }

    fun spawnCompanion(handle: Long, id: Int, x: Float, y: Float, shellId: String = "aria") {
        val rt = fixtures[handle]
        if (rt != null) rt.spawn(shellId, x, y, id)
        else if (useNative(handle)) {
            runCatching {
                try {
                    nativeSpawnCompanionWithShell(handle, id, x, y, shellId)
                } catch (_: UnsatisfiedLinkError) {
                    nativeSpawnCompanion(handle, id, x, y)
                }
            }
        }
    }

    fun spawnItem(handle: Long, id: Int, itemType: Int, x: Float, y: Float) {
        val rt = fixtures[handle]
        if (rt != null) rt.spawnItem(id, itemType, x, y)
        else if (useNative(handle)) {
            runCatching { nativeSpawnItem(handle, id, itemType, x, y) }
        }
    }

    fun handleDrag(handle: Long, id: Int, x: Float, y: Float) {
        val rt = fixtures[handle]
        if (rt != null) rt.handleDrag(id, x, y)
        else if (useNative(handle)) runCatching { nativeHandleDrag(handle, id, x, y) }
    }

    fun releaseDrag(handle: Long, id: Int, vx: Float, vy: Float) {
        val rt = fixtures[handle]
        if (rt != null) rt.releaseDrag(id, vx, vy)
        else if (useNative(handle)) runCatching { nativeReleaseDrag(handle, id, vx, vy) }
    }

    fun wallJumpOff(handle: Long, id: Int, pushInwardSpeed: Float, upwardImpulse: Float) {
        val rt = fixtures[handle]
        if (rt != null) rt.wallJumpOff(id, pushInwardSpeed, upwardImpulse)
        else if (useNative(handle)) {
            runCatching { nativeWallJumpOff(handle, id, pushInwardSpeed, upwardImpulse) }
        }
    }

    fun userGrabStart(handle: Long, id: Int, currentTime: Double) {
        val rt = fixtures[handle]
        if (rt != null) rt.userGrabStart(id, currentTime)
        else if (useNative(handle)) {
            runCatching { nativeUserGrabStart(handle, id, currentTime) }
        }
    }

    fun userGrabEnd(handle: Long, id: Int) {
        val rt = fixtures[handle]
        if (rt != null) rt.userGrabEnd(id)
        else if (useNative(handle)) {
            runCatching { nativeUserGrabEnd(handle, id) }
        }
    }

    fun setPerformanceMode(handle: Long, mode: Int) {
        val rt = fixtures[handle]
        if (rt != null) rt.setPerformanceMode(handle, mode)
        else if (useNative(handle)) {
            runCatching { nativeSetPerformanceMode(handle, mode) }
        }
    }

    fun setAction(handle: Long, id: Int, actionName: String): Boolean {
        val rt = fixtures[handle]
        if (rt != null) return rt.setAction(id, actionName)
        return if (useNative(handle)) runCatching { nativeSetAction(handle, id, actionName) }.getOrDefault(false) else false
    }

    fun executeRpc(handle: Long, rpcJson: String): String {
        val rt = fixtures[handle]
        if (rt != null) return rt.executeRpcJson(rpcJson)
        if (useNative(handle)) {
            return runCatching { nativeExecuteRpc(handle, rpcJson) }.getOrElse {
                "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32603,\"message\":\"JNI error\"}}"
            }
        }
        return "{\"jsonrpc\":\"2.0\",\"id\":null,\"error\":{\"code\":-32603,\"message\":\"Invalid handle\"}}"
    }

    private val ioExecutor = Executors.newFixedThreadPool(4) { runnable ->
        Thread(runnable, "GhostNShell-RpcIO").apply { isDaemon = true }
    }

    fun executeRpcEnvelope(handle: Long, method: String, params: Map<String, Any?> = emptyMap()): Map<String, Any?> {
        val reqJson = JsonCodec.stringify(
            linkedMapOf("jsonrpc" to "2.0", "id" to rpcCounter.getAndIncrement(), "method" to method, "params" to params),
        )
        return JsonCodec.parseObject(executeRpc(handle, reqJson))
    }

    fun executeRpcMap(handle: Long, method: String, params: Map<String, Any?> = emptyMap()): Map<String, Any?> {
        val env = executeRpcEnvelope(handle, method, params)
        return env.obj("result") ?: emptyMap()
    }

    suspend fun executeRpcEnvelopeAsync(
        handle: Long,
        method: String,
        params: Map<String, Any?> = emptyMap(),
    ): Map<String, Any?> = withContext(Dispatchers.IO) {
        executeRpcEnvelope(handle, method, params)
    }

    suspend fun executeRpcAsync(
        handle: Long,
        method: String,
        params: Map<String, Any?> = emptyMap(),
    ): Map<String, Any?> = withContext(Dispatchers.IO) {
        executeRpcMap(handle, method, params)
    }

    fun executeRpcBg(
        handle: Long,
        method: String,
        params: Map<String, Any?> = emptyMap(),
        onMainResult: (Map<String, Any?>) -> Unit,
    ) {
        ioExecutor.execute {
            val res = runCatching { executeRpcMap(handle, method, params) }.getOrElse { emptyMap() }
            val mainLooper = runCatching { Looper.getMainLooper() }.getOrNull()
            if (mainLooper != null) {
                Handler(mainLooper).post { onMainResult(res) }
            } else {
                onMainResult(res)
            }
        }
    }

    fun readSnapshotsZeroCopy(maxCompanions: Int = 256): List<CompanionSnapshot> {
        check(Looper.myLooper() == Looper.getMainLooper()) {
            "NativeEngine.readSnapshotsZeroCopy must be called exclusively from Main Looper"
        }
        val handle = sharedHandle
        if (handle == 0L) return emptyList()
        val buf = directBuffer ?: getDirectBuffer(handle)?.also { directBuffer = it } ?: return emptyList()
        return parseSnapshotsFromBuffer(buf, handle, maxCompanions)
    }

    fun readSnapshotsZeroCopy(directBuffer: ByteBuffer?, maxCompanions: Int = 256): List<CompanionSnapshot> {
        check(Looper.myLooper() == Looper.getMainLooper()) {
            "NativeEngine.readSnapshotsZeroCopy must be called exclusively from Main Looper"
        }
        val handle = sharedHandle
        val buf = directBuffer ?: (if (handle != 0L) (this.directBuffer ?: getDirectBuffer(handle)?.also { this.directBuffer = it }) else null) ?: return emptyList()
        return parseSnapshotsFromBuffer(buf, handle, maxCompanions)
    }

    private fun parseSnapshotsFromBuffer(buf: ByteBuffer, handle: Long, maxCompanions: Int): List<CompanionSnapshot> {
        val effectiveHandle = if (handle != 0L) handle else (bufferHandles[System.identityHashCode(buf)] ?: 0L)
        if (effectiveHandle != 0L && useNative(effectiveHandle)) {
            val slot = nativeBeginSnapshotRead(effectiveHandle)
            if (slot !in 0..2) {
                throw IllegalStateException("Snapshot lease rejected: $slot")
            }
            try {
                return readSnapshotsSlot(buf, slot * 16384, maxCompanions)
            } finally {
                nativeEndSnapshotRead(effectiveHandle)
            }
        }
        return readSnapshotsSlot(buf, 0, maxCompanions)
    }

    private fun readSnapshotsSlot(buf: ByteBuffer, bufferBaseOffset: Int, maxCompanions: Int): List<CompanionSnapshot> {
        val count = min(256, maxCompanions)
        val capacity = buf.capacity()
        val out = ArrayList<CompanionSnapshot>(count)
        for (i in 0 until count) {
            val base = bufferBaseOffset + (i * SNAPSHOT_STRIDE_BYTES)
            if (base + SNAPSHOT_STRIDE_BYTES > capacity) break
            val id = buf.getInt(base + 0)
            if (id == 0) continue
            out.add(
                CompanionSnapshot(
                    companionId = id,
                    x = buf.getFloat(base + 4),
                    y = buf.getFloat(base + 8),
                    vx = buf.getFloat(base + 12),
                    vy = buf.getFloat(base + 16),
                    scaleX = buf.getFloat(base + 20),
                    scaleY = buf.getFloat(base + 24),
                    rotation = buf.getFloat(base + 28),
                    stateFlags = buf.getInt(base + 32),
                    locomotionState = buf.get(base + 36).toInt() and 0xFF,
                    facingLeft = buf.get(base + 37).toInt() != 0,
                    isDragging = buf.get(base + 38).toInt() != 0,
                    isGrounded = buf.get(base + 39).toInt() != 0,
                    isClimbing = buf.get(base + 40).toInt() != 0,
                    currentActionId = buf.get(base + 41).toInt() and 0xFF,
                    currentFrame = buf.getShort(base + 42).toInt() and 0xFFFF,
                    totalFrames = buf.getShort(base + 44).toInt() and 0xFFFF,
                    screenWidth = buf.getShort(base + 46).toInt(),
                    screenHeight = buf.getShort(base + 48).toInt(),
                    auraIntensity = buf.getFloat(base + 52),
                    contactShadowY = buf.getFloat(base + 56),
                    contactShadowOpacity = buf.getFloat(base + 60),
                ),
            )
        }
        return out
    }

    fun close() {
        check(Looper.myLooper() == Looper.getMainLooper()) {
            "NativeEngine.close must be called exclusively from Main Looper"
        }
        if (sharedHandle != 0L) {
            destroy(sharedHandle)
            sharedHandle = 0L
            directBuffer = null
        }
    }
}
