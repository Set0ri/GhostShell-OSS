package com.ghostnshell

import java.nio.ByteBuffer

/** Optional adapter for JVM fixtures. Android builds only provide the JNI implementation. */
internal interface EngineFixture {
    val snapshot: ByteBuffer
    fun saveState()
    fun tick(dt: Float)
    fun spawn(shellId: String, x: Float, y: Float, id: Int)
    fun spawnItem(id: Int, itemType: Int, x: Float, y: Float)
    fun handleDrag(id: Int, x: Float, y: Float)
    fun releaseDrag(id: Int, vx: Float, vy: Float)
    fun wallJumpOff(id: Int, pushInwardSpeed: Float, upwardImpulse: Float)
    fun userGrabStart(id: Int, currentTime: Double)
    fun userGrabEnd(id: Int)
    fun setPerformanceMode(handle: Long, mode: Int)
    fun setAction(id: Int, actionName: String): Boolean
    fun executeRpcJson(rawJson: String): String
}
