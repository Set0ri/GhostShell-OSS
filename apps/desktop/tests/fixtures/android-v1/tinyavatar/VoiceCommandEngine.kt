package com.example.tinyavatar

import java.util.Locale

/**
 * Strongly typed mascot commands triggered via voice input.
 */
enum class MascotCommand(val displayName: String, val feedbackText: String, val emoji: String) {
    JUMP("Jump", "Jumping up! 🦘", "🦘"),
    WALK("Walk", "Walking along! 🐾", "🐾"),
    WALK_LEFT("Walk Left", "Walking to the left! 🐾", "⬅️"),
    WALK_RIGHT("Walk Right", "Walking to the right! 🐾", "➡️"),
    RUN_LEFT("Run Left", "Dashing left! 💨", "⚡"),
    RUN_RIGHT("Run Right", "Dashing right! 💨", "⚡"),
    CLIMB("Climb", "Climbing up! 🧗", "🧗"),
    SIT("Sit", "Sitting down to relax! 🛋️", "🛋️"),
    STAND("Stand", "Standing still! 🛑", "🛑"),
    SLEEP("Sleep", "", "💤"),
    DANCE("Dance", "Party time! Dancing! 💃✨", "💃"),
    CRAWL("Crawl", "Sneaking around! 🥷", "🥷"),
    DROP("Drop", "Dropping down! 🪂", "🪂"),
    RECENTER("Recenter", "Recentering on screen! 🎯", "🎯"),
    SCREENSHOT("Screenshot", "Analyzing screen snapshot! 📸", "📸"),
    HELP("Help", "You can say: walk, jump, sleep, climb, dance, screenshot, or stop! 🎙️", "💡")
}

sealed class VoiceCommandResult {
    data class Success(val command: MascotCommand, val feedbackText: String) : VoiceCommandResult()
    data class Unrecognized(val rawText: String, val suggestionText: String) : VoiceCommandResult()
}

/**
 * Modular parser and matcher for voice commands with synonyms, punctuation cleaning,
 * and robust fallbacks.
 */
object VoiceCommandEngine {

    private val commandPatterns: List<Pair<MascotCommand, List<String>>> = listOf(
        MascotCommand.JUMP to listOf("jump", "hop", "leap", "bounce", "spring", "jump up"),
        MascotCommand.RUN_LEFT to listOf("run left", "dash left", "sprint left", "fast left", "sprint to the left", "run to the left"),
        MascotCommand.RUN_RIGHT to listOf("run right", "dash right", "sprint right", "fast right", "sprint to the right", "run to the right"),
        MascotCommand.WALK_LEFT to listOf("walk left", "go left", "step left", "move left", "head left", "turn left", "walk to the left", "walk to left", "go to the left", "go to left", "move to the left", "move to left", "left"),
        MascotCommand.WALK_RIGHT to listOf("walk right", "go right", "step right", "move right", "head right", "turn right", "walk to the right", "walk to right", "go to the right", "go to right", "move to the right", "move to right", "right"),
        MascotCommand.WALK to listOf("walk", "start walking", "take a walk", "stroll", "move", "keep walking", "go forward", "move forward", "walk forward"),
        MascotCommand.CLIMB to listOf("climb", "climb wall", "climb up", "scale wall", "scale the wall", "go up"),
        MascotCommand.SIT to listOf("sit", "sit down", "take a seat", "rest on floor"),
        MascotCommand.STAND to listOf("stand", "stand up", "stop", "freeze", "halt", "stay", "wait", "hold on", "pause", "wake up", "wake", "get up"),
        MascotCommand.SLEEP to listOf("sleep", "go to sleep", "fall asleep", "sleep now", "time to sleep", "take a nap", "have a nap", "cozy nap", "bedtime", "goodnight", "snooze", "take rest", "rest", "lie down", "lay down", "sleep please"),
        MascotCommand.DANCE to listOf("dance", "spin", "spin head", "party", "celebrate", "wiggle", "groove"),
        MascotCommand.CRAWL to listOf("crawl", "creep", "sneak", "crawl around"),
        MascotCommand.DROP to listOf("drop", "fall", "fall down", "drop down", "come down"),
        MascotCommand.RECENTER to listOf("recenter", "center", "come here", "reset position", "reset"),
        MascotCommand.SCREENSHOT to listOf("screenshot", "take screenshot", "take a screenshot", "capture screen", "screen snapshot", "snapshot", "look at my screen", "look at screen", "analyze screen"),
        MascotCommand.HELP to listOf("help", "what can you do", "commands", "options", "what do you do", "instructions")
    )

    /**
     * Parses spoken raw text into a recognized [VoiceCommandResult].
     */
    fun parse(rawInput: String?): VoiceCommandResult {
        if (rawInput.isNullOrBlank()) {
            return VoiceCommandResult.Unrecognized("", "I didn't hear anything! Try saying 'walk', 'jump', or 'sleep'.")
        }

        val cleaned = cleanInput(rawInput)

        // 1. Direct exact or substring phrase match (ordered from most specific to least specific)
        for ((command, synonyms) in commandPatterns) {
            for (synonym in synonyms) {
                if (cleaned == synonym || cleaned.startsWith("$synonym ") || cleaned.endsWith(" $synonym") || cleaned.contains(" $synonym ")) {
                    return VoiceCommandResult.Success(command, command.feedbackText)
                }
            }
        }

        // 2. Token set match: check if key command words are contained in the input
        val tokens = cleaned.split("\\s+".toRegex()).toSet()
        if ("jump" in tokens || "hop" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.JUMP, MascotCommand.JUMP.feedbackText)
        }
        if ("climb" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.CLIMB, MascotCommand.CLIMB.feedbackText)
        }
        if ("screenshot" in tokens || "snapshot" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.SCREENSHOT, MascotCommand.SCREENSHOT.feedbackText)
        }
        if ("left" in tokens) {
            return if ("run" in tokens || "dash" in tokens || "fast" in tokens || "sprint" in tokens) {
                VoiceCommandResult.Success(MascotCommand.RUN_LEFT, MascotCommand.RUN_LEFT.feedbackText)
            } else {
                VoiceCommandResult.Success(MascotCommand.WALK_LEFT, MascotCommand.WALK_LEFT.feedbackText)
            }
        }
        if ("right" in tokens) {
            return if ("run" in tokens || "dash" in tokens || "fast" in tokens || "sprint" in tokens) {
                VoiceCommandResult.Success(MascotCommand.RUN_RIGHT, MascotCommand.RUN_RIGHT.feedbackText)
            } else {
                VoiceCommandResult.Success(MascotCommand.WALK_RIGHT, MascotCommand.WALK_RIGHT.feedbackText)
            }
        }
        if ("walk" in tokens || "stroll" in tokens || "step" in tokens || "move" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.WALK, MascotCommand.WALK.feedbackText)
        }
        if ("stop" in tokens || "freeze" in tokens || "halt" in tokens || "stay" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.STAND, MascotCommand.STAND.feedbackText)
        }
        if ("sit" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.SIT, MascotCommand.SIT.feedbackText)
        }
        if ("sleep" in tokens || "nap" in tokens || "snooze" in tokens || "bedtime" in tokens || "rest" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.SLEEP, MascotCommand.SLEEP.feedbackText)
        }
        if ("dance" in tokens || "spin" in tokens || "party" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.DANCE, MascotCommand.DANCE.feedbackText)
        }
        if ("crawl" in tokens || "creep" in tokens || "sneak" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.CRAWL, MascotCommand.CRAWL.feedbackText)
        }
        if ("center" in tokens || "recenter" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.RECENTER, MascotCommand.RECENTER.feedbackText)
        }
        if ("help" in tokens) {
            return VoiceCommandResult.Success(MascotCommand.HELP, MascotCommand.HELP.feedbackText)
        }

        return VoiceCommandResult.Unrecognized(
            rawText = rawInput,
            suggestionText = "Heard '$rawInput'. Try saying: walk left, walk right, jump, sleep, or stop! 🎙️"
        )
    }

    private fun cleanInput(input: String): String {
        var res = input.lowercase(Locale.ROOT)
            .replace("[^a-z0-9\\s]".toRegex(), " ")
            .trim()
            .replace("\\s+".toRegex(), " ")
        // Normalize out common companion names and filler prefixes
        val companionNames = listOf(
            "chopper", "chpper", "tony", "luffy", "nika", "rei", "ayanami", "cyber", "witch", "android",
            "raven", "rachel", "azarath",
            "yor", "forger", "thorn",
            "yoruichi", "shihoin", "shunko",
            "plugsuit", "strelizia", "pistil", "darling", "002",
            "lucy", "lucyna", "edgerunner", "cyberpunk", "lounge",
            "kallen", "kozuki", "stadtfeld", "guren", "c c", "cc", "lelouch", "zero", "geass",
            "robin", "zoro", "robot", "roz",
            "zero two", "gojo", "jennie", "lisa", "pip", "antigravity", "vesper", "ignis",
            "draco", "malfoy", "harry", "potter", "kaori", "korra", "avatar", "companion", "shimeji"
        )
        for (name in companionNames) {
            res = res.replace("\\b$name\\b".toRegex(), " ")
        }
        return res.trim().replace("\\s+".toRegex(), " ")
    }
}
