package com.example.tinyavatar

import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class ScreenClipTest {
    @Test fun eightSecondsFromFirstFrame() = runTest {
        val frames = mutableListOf<Long>()
        val complete = sampleScreenClip({ testScheduler.currentTime }, capture = {
            if (frames.isEmpty()) delay(5000)
            testScheduler.currentTime
        }) { index, frame ->
            assertEquals(frames.size, index)
            frames.add(frame)
        }
        assertTrue(complete)
        assertEquals(listOf(5000L, 7666L, 10333L, 13000L), frames)
    }

    @Test fun deniedOrMissingFrameDiscardsClip() = runTest {
        for (count in 0..3) {
            val frames = mutableListOf<Int>()
            val complete = sampleScreenClip({ testScheduler.currentTime }, capture = {
                frames.size.takeIf { it < count }
            }) { _, frame -> frames.add(frame) }
            assertFalse(complete)
            assertEquals(count, frames.size)
        }
    }

    @Test fun cancellationPreventsLaterCaptures() = runTest {
        var calls = 0
        val clip = launch {
            sampleScreenClip({ testScheduler.currentTime }, capture = { calls++ }) { _, _ -> }
            error("Should not complete")
        }
        delay(3000)
        clip.cancelAndJoin()
        assertEquals(2, calls)
    }
}
