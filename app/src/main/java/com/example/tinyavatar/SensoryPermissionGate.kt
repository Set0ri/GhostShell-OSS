package com.example.tinyavatar

/**
 * Per-Modality Consent State Machine, Privacy Shutter & Sensitive App/Window Redaction (GhostShell 1.0).
 */
enum class SensoryPermissionState {
    UNASKED,
    IMPLICIT_USER_INTENT,
    SESSION_ONLY,
    GRANTED,
    DENIED
}

enum class PermissionDenialCode {
    OK,
    PRIVACY_SHIELD_ACTIVE,
    SENSITIVE_WINDOW_REDACTED,
    PERMISSION_DENIED,
    CONSENT_REQUIRED,
    UNKNOWN_MODALITY
}

data class PermissionAccessVerdict(
    val allowed: Boolean,
    val state: SensoryPermissionState,
    val code: PermissionDenialCode,
    val message: String
)

data class PermissionSnapshot(
    val privacyShieldPaused: Boolean,
    val permissions: Map<String, SensoryPermissionState>,
    val sensitiveKeywords: List<String>
)

class SensoryPermissionGate(
    initialPrivacyShieldPaused: Boolean = false,
    initialPermissions: Map<String, SensoryPermissionState> = emptyMap(),
    sensitiveKeywords: Collection<String> = DEFAULT_SENSITIVE_KEYWORDS
) {
    companion object {
        val DEFAULT_SENSITIVE_KEYWORDS = listOf(
            "1password",
            "bitwarden",
            "keepass",
            "lastpass",
            "dashlane",
            "incognito",
            "inprivate",
            "private browsing",
            "tor browser",
            "seed phrase",
            "metamask",
            "authenticator"
        )

        val DEFAULT_MODALITY_PERMISSIONS = mapOf(
            "attachment" to SensoryPermissionState.IMPLICIT_USER_INTENT,
            "screenshot" to SensoryPermissionState.IMPLICIT_USER_INTENT,
            "video" to SensoryPermissionState.UNASKED,
            "liveshare" to SensoryPermissionState.UNASKED
        )
    }

    private val lock = Any()
    private val permissions = LinkedHashMap<String, SensoryPermissionState>()
    private val keywords = LinkedHashSet<String>()
    private val listeners = LinkedHashMap<String, (Boolean) -> Unit>()

    @Volatile
    var privacyShieldPaused: Boolean = initialPrivacyShieldPaused
        private set

    init {
        permissions.putAll(DEFAULT_MODALITY_PERMISSIONS)
        permissions.putAll(initialPermissions)
        sensitiveKeywords.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.forEach { keywords.add(it) }
    }

    fun registerModalityPermission(
        modalityId: String,
        defaultState: SensoryPermissionState = SensoryPermissionState.UNASKED
    ): SensoryPermissionState = synchronized(lock) {
        permissions.getOrPut(modalityId) { defaultState }
    }

    fun getPermission(modalityId: String): SensoryPermissionState = synchronized(lock) {
        permissions[modalityId] ?: SensoryPermissionState.UNASKED
    }

    fun setPermission(modalityId: String, state: SensoryPermissionState): SensoryPermissionState = synchronized(lock) {
        permissions[modalityId] = state
        state
    }

    fun setPrivacyShield(paused: Boolean): Boolean {
        val changed: Boolean
        val snapshotListeners: List<(Boolean) -> Unit>
        synchronized(lock) {
            changed = privacyShieldPaused != paused
            privacyShieldPaused = paused
            snapshotListeners = if (changed) listeners.values.toList() else emptyList()
        }
        if (changed) {
            snapshotListeners.forEach { cb ->
                try {
                    cb(paused)
                } catch (_: Throwable) {}
            }
        }
        return paused
    }

    fun isWindowOrPackageSensitive(labelOrPackage: String?): Boolean {
        if (labelOrPackage.isNullOrBlank()) return false
        val lower = labelOrPackage.lowercase()
        return synchronized(lock) {
            keywords.any { kw -> kw.isNotEmpty() && lower.contains(kw) }
        }
    }

    fun evaluateAccess(
        modalityId: String,
        activeWindowOrPackage: String? = null,
        userInitiated: Boolean = false
    ): PermissionAccessVerdict {
        if (modalityId.isBlank()) {
            return PermissionAccessVerdict(
                allowed = false,
                state = SensoryPermissionState.DENIED,
                code = PermissionDenialCode.UNKNOWN_MODALITY,
                message = "Unknown sensory modality."
            )
        }

        val isAttachment = modalityId == "attachment"
        if (privacyShieldPaused && !isAttachment) {
            return PermissionAccessVerdict(
                allowed = false,
                state = getPermission(modalityId),
                code = PermissionDenialCode.PRIVACY_SHIELD_ACTIVE,
                message = "Privacy Shutter is active; screen perception is paused."
            )
        }

        if (!isAttachment && isWindowOrPackageSensitive(activeWindowOrPackage)) {
            return PermissionAccessVerdict(
                allowed = false,
                state = getPermission(modalityId),
                code = PermissionDenialCode.SENSITIVE_WINDOW_REDACTED,
                message = "Sensitive foreground app/window detected; capture automatically paused."
            )
        }

        return when (val st = getPermission(modalityId)) {
            SensoryPermissionState.DENIED -> PermissionAccessVerdict(
                allowed = false,
                state = st,
                code = PermissionDenialCode.PERMISSION_DENIED,
                message = "Permission for '$modalityId' has been denied."
            )
            SensoryPermissionState.IMPLICIT_USER_INTENT -> {
                if (isAttachment || userInitiated) {
                    PermissionAccessVerdict(true, st, PermissionDenialCode.OK, "Explicit user intent permitted.")
                } else {
                    PermissionAccessVerdict(
                        allowed = false,
                        state = st,
                        code = PermissionDenialCode.CONSENT_REQUIRED,
                        message = "Unprompted background capture for '$modalityId' requires session or explicit permission."
                    )
                }
            }
            SensoryPermissionState.UNASKED -> {
                if (userInitiated) {
                    PermissionAccessVerdict(true, st, PermissionDenialCode.OK, "One-shot user action permitted.")
                } else {
                    PermissionAccessVerdict(
                        allowed = false,
                        state = st,
                        code = PermissionDenialCode.CONSENT_REQUIRED,
                        message = "Explicit consent is required before enabling '$modalityId'."
                    )
                }
            }
            SensoryPermissionState.SESSION_ONLY, SensoryPermissionState.GRANTED ->
                PermissionAccessVerdict(true, st, PermissionDenialCode.OK, "Access permitted.")
        }
    }

    fun clearSessionGrants() = synchronized(lock) {
        val sessionKeys = permissions.filterValues { it == SensoryPermissionState.SESSION_ONLY }.keys.toList()
        sessionKeys.forEach { permissions[it] = SensoryPermissionState.UNASKED }
    }

    fun getSnapshot(): PermissionSnapshot = synchronized(lock) {
        PermissionSnapshot(
            privacyShieldPaused = privacyShieldPaused,
            permissions = LinkedHashMap(permissions),
            sensitiveKeywords = keywords.toList()
        )
    }

    fun onPrivacyShieldChange(listenerId: String, callback: (Boolean) -> Unit) = synchronized(lock) {
        listeners[listenerId] = callback
    }

    fun offPrivacyShieldChange(listenerId: String) = synchronized(lock) {
        listeners.remove(listenerId)
    }
}
