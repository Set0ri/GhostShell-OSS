package com.ghostnshell

import com.ghostnshell.engine.AndroidHostRuntime
import com.ghostnshell.engine.WorldItemKt
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicLong
import org.junit.After
import org.junit.Before

/** Historical client used as a deterministic fixture for JVM and screenshot tests only. */
abstract class EngineFixtureTest {
    @Before fun installFixture() { NativeEngine.forceManagedRuntime = true }
    @After fun removeFixture() { NativeEngine.forceManagedRuntime = false }
}

internal var NativeEngine.forceManagedRuntime: Boolean
    get() = bindings === ReferenceEngine
    set(enabled) { bindings = if (enabled) ReferenceEngine else NativeBindings() }

internal fun NativeEngine.getManagedRuntime(handle: Long): AndroidHostRuntime? =
    ReferenceEngine.sessions[handle]

private object ReferenceEngine : NativeBindings() {
    override val direct = false
    val sessions = ConcurrentHashMap<Long, AndroidHostRuntime>()
    private val next = AtomicLong(0)
    private fun session(handle: Long) = sessions.getValue(handle)

    override fun create(width: Int, height: Int, dataDir: File?): Long {
        val id = next.decrementAndGet()
        sessions[id] = AndroidHostRuntime(width, height, dataDir, false)
        return id
    }

    override fun destroy(handle: Long) { sessions.remove(handle)?.saveState() }
    override fun buffer(handle: Long): ByteBuffer = session(handle).sim.directSnapshotBuffer
    override fun tick(handle: Long, dt: Float) = session(handle).tick(dt)
    override fun spawn(handle: Long, id: Int, x: Float, y: Float, shellId: String) {
        session(handle).spawnShell(shellId, x, y, id)
    }
    override fun handleDrag(handle: Long, id: Int, x: Float, y: Float) = session(handle).handleDrag(id, x, y)
    override fun releaseDrag(handle: Long, id: Int, vx: Float, vy: Float) = session(handle).releaseDrag(id, vx, vy)
    override fun setAction(handle: Long, id: Int, actionName: String) = session(handle).setAction(id, actionName)
    override fun executeRpc(handle: Long, rpcJson: String) = session(handle).executeRpcJson(rpcJson)

    override fun spawnItem(handle: Long, id: Int, itemType: Int, x: Float, y: Float) {
        val rt = session(handle)
        val kind = when (itemType) { 0 -> "coin"; 1 -> "meat"; else -> "food" }
        rt.sim.items.add(WorldItemKt(id, kind, x, y))
    }

    override fun wallJumpOff(handle: Long, id: Int, pushInwardSpeed: Float, upwardImpulse: Float) {
        val rt = session(handle)
        rt.sim.companions.firstOrNull { it.companionId == id }?.apply {
            isClimbing = false
            isGrounded = false
            vx = if (x < rt.sim.screenWidth * 0.5f) kotlin.math.abs(pushInwardSpeed) else -kotlin.math.abs(pushInwardSpeed)
            vy = -kotlin.math.abs(upwardImpulse)
            facingLeft = vx < 0f
            rt.sim.syncDirectBuffer()
        }
    }

    override fun userGrabStart(handle: Long, id: Int, currentTime: Double) {
        val rt = session(handle)
        rt.sim.companions.firstOrNull { it.companionId == id }?.apply {
            leasePriority = 3
            leaseHolder = "user_grab"
            leaseExpiresSec = currentTime + 3600.0
        }
    }

    override fun userGrabEnd(handle: Long, id: Int) {
        val rt = session(handle)
        rt.sim.companions.firstOrNull { it.companionId == id }?.apply {
            if (leasePriority >= 3) {
                leasePriority = 0
                leaseHolder = ""
            }
        }
    }

    override fun setPerformanceMode(handle: Long, mode: Int) {
        val name = when (mode) {
            0 -> "HighestPerformance"
            2 -> "HighestQuality"
            3 -> "Custom"
            4 -> "Eco"
            5 -> "Turbo"
            6 -> "Ultra"
            else -> "Balanced"
        }
        NativeEngine.executeRpcMap(handle, "engine.set_performance_mode", mapOf("mode" to name))
    }
}
