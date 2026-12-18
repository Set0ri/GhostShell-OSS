package com.ghostnshell

import com.ghostnshell.engine.AndroidHostRuntime
import com.ghostnshell.engine.WorldItemKt
import java.nio.ByteBuffer
import org.junit.After
import org.junit.Before

/** Historical client used as a deterministic fixture for JVM and screenshot tests only. */
abstract class EngineFixtureTest {
    @Before fun installFixture() { NativeEngine.forceManagedRuntime = true }
    @After fun removeFixture() { NativeEngine.forceManagedRuntime = false }
}

internal var NativeEngine.forceManagedRuntime: Boolean
    get() = fixtureFactory != null
    set(enabled) {
        fixtureFactory = if (enabled) { w, h, dir, spawn ->
            ReferenceEngine(AndroidHostRuntime(w, h, dir, spawn))
        } else null
    }

internal fun NativeEngine.getManagedRuntime(handle: Long): AndroidHostRuntime? =
    (fixtures[handle] as? ReferenceEngine)?.rt

private class ReferenceEngine(val rt: AndroidHostRuntime) : EngineFixture {
    override val snapshot: ByteBuffer get() = rt.sim.directSnapshotBuffer
    override fun saveState() = rt.saveState()
    override fun tick(dt: Float) = rt.tick(dt)
    override fun spawn(shellId: String, x: Float, y: Float, id: Int) { rt.spawnShell(shellId, x, y, id) }
    override fun handleDrag(id: Int, x: Float, y: Float) = rt.handleDrag(id, x, y)
    override fun releaseDrag(id: Int, vx: Float, vy: Float) = rt.releaseDrag(id, vx, vy)
    override fun setAction(id: Int, actionName: String) = rt.setAction(id, actionName)
    override fun executeRpcJson(rawJson: String) = rt.executeRpcJson(rawJson)

    override fun spawnItem(id: Int, itemType: Int, x: Float, y: Float) {
        val kind = when (itemType) { 0 -> "coin"; 1 -> "meat"; else -> "food" }
        rt.sim.items.add(WorldItemKt(id, kind, x, y))
    }

    override fun wallJumpOff(id: Int, pushInwardSpeed: Float, upwardImpulse: Float) {
        rt.sim.companions.firstOrNull { it.companionId == id }?.apply {
            isClimbing = false
            isGrounded = false
            vx = if (x < rt.sim.screenWidth * 0.5f) kotlin.math.abs(pushInwardSpeed) else -kotlin.math.abs(pushInwardSpeed)
            vy = -kotlin.math.abs(upwardImpulse)
            facingLeft = vx < 0f
            rt.sim.syncDirectBuffer()
        }
    }

    override fun userGrabStart(id: Int, currentTime: Double) {
        rt.sim.companions.firstOrNull { it.companionId == id }?.apply {
            leasePriority = 3
            leaseHolder = "user_grab"
            leaseExpiresSec = currentTime + 3600.0
        }
    }

    override fun userGrabEnd(id: Int) {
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
