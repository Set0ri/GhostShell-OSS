package com.example.tinyavatar

import android.util.Log

data class CompressedFrame(
    val imageIndex: Int,
    val velocityX: Int,
    val velocityY: Int,
    val actionName: String
)

object TinyAvatarActionCache {
    private const val TAG = "TinyAvatarActionCache"
    
    // Cache maps: Name -> Flattened/Compressed frame timeline lists
    private val behaviorTimelineCache = HashMap<String, List<CompressedFrame>>()
    private val actionTimelineCache = HashMap<String, List<CompressedFrame>>()
    
    /**
     * Precomputes and flattens a behavior's multi-action sequence of frames into a 
     * single, tick-indexed timeline list, achieving direct O(1) tick lookup performance.
     */
    @Synchronized
    fun getBehaviorTimeline(behaviorName: String): List<CompressedFrame> {
        val cached = behaviorTimelineCache[behaviorName]
        if (cached != null) return cached
        
        val timeline = compressBehaviorSequence(behaviorName)
        behaviorTimelineCache[behaviorName] = timeline
        return timeline
    }
    
    /**
     * Precomputes and flattens a single action's frames into a tick-indexed timeline list 
     * to support fast testing mode and standalone animations.
     */
    @Synchronized
    fun getActionTimeline(actionName: String): List<CompressedFrame> {
        val cached = actionTimelineCache[actionName]
        if (cached != null) return cached
        
        val timeline = compressAction(actionName)
        actionTimelineCache[actionName] = timeline
        return timeline
    }
    
    private fun compressBehaviorSequence(behaviorName: String): List<CompressedFrame> {
        val behaviorDef = TinyAvatarBehaviorEngine.behaviors[behaviorName]
            ?: return listOf(CompressedFrame(1, 0, 0, "Stand"))
            
        val compressed = ArrayList<CompressedFrame>()
        for (actionName in behaviorDef.actionsSequence) {
            val actionDef = TinyAvatarBehaviorEngine.actions[actionName] ?: continue
            for (frame in actionDef.frames) {
                // Decompress the frame duration into a sequential flat series of ticks
                val duration = frame.duration.coerceAtLeast(1)
                for (i in 0 until duration) {
                    compressed.add(
                        CompressedFrame(
                            imageIndex = frame.imageIndex,
                            velocityX = frame.velocityX,
                            velocityY = frame.velocityY,
                            actionName = actionName
                        )
                    )
                }
            }
        }
        
        if (compressed.isEmpty()) {
            compressed.add(CompressedFrame(1, 0, 0, "Stand"))
        }
        
        Log.i(TAG, "[SUCCESS] Compressed behavior sequence '$behaviorName' into ${compressed.size} tick-frames.")
        return compressed
    }
    
    private fun compressAction(actionName: String): List<CompressedFrame> {
        val actionDef = TinyAvatarBehaviorEngine.actions[actionName]
            ?: return listOf(CompressedFrame(1, 0, 0, "Stand"))
            
        val compressed = ArrayList<CompressedFrame>()
        for (frame in actionDef.frames) {
            val duration = frame.duration.coerceAtLeast(1)
            for (i in 0 until duration) {
                compressed.add(
                    CompressedFrame(
                        imageIndex = frame.imageIndex,
                        velocityX = frame.velocityX,
                        velocityY = frame.velocityY,
                        actionName = actionName
                    )
                )
            }
        }
        
        if (compressed.isEmpty()) {
            compressed.add(CompressedFrame(1, 0, 0, "Stand"))
        }
        
        Log.i(TAG, "[SUCCESS] Compressed single action '$actionName' into ${compressed.size} tick-frames.")
        return compressed
    }
    
    @Synchronized
    fun clearCache() {
        behaviorTimelineCache.clear()
        actionTimelineCache.clear()
        Log.d(TAG, "[DEBUG] Cleared behavioral action compression timelines cache.")
    }
}
