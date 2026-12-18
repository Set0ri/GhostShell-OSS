package com.ghostnshell.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/**
 * GhostNShell 2.0 — Milestone M4 AI Models & Nano-USD Budget Screen (`BudgetScreen.kt`)
 *
 * Exposes dynamic model selection, nano-USD spending cap enforcement, and token ledger:
 * - Providers: Gemini, Claude, OpenAI, OpenRouter, Local Ollama.
 * - Micro-cost tracking with sub-cent precision ($0.000000).
 * - Hard spending cap with instant local enforcement.
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun BudgetScreen(
    engineHandle: Long = 0L,
    modifier: Modifier = Modifier,
) {
    AiHubBudgetScreen(engineHandle = engineHandle)
}
