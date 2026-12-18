// Report only active/inactive. Never subscribe to keyboard events or read key codes.
import CoreGraphics
import Foundation
import Darwin

struct TypingBurst {
    private var count: UInt32
    private var sampled: Double
    private var lastPress = -Double.infinity
    private var activeUntil = -Double.infinity

    init(count: UInt32, now: Double) {
        self.count = count
        sampled = now
    }

    mutating func update(count current: UInt32, age: Double, now: Double) -> Bool {
        let delta = current &- count
        // Ignore stale input after sleep or a WindowServer reset.
        let recent = now - sampled < 2
        let timestamp = now - age
        let newTime = age >= 0 && timestamp > sampled && timestamp > lastPress + 0.01
        let newCount = delta > 0 && delta < 1000
        if recent && (newCount || newTime) {
            // A short burst can begin and end between consecutive polls.
            let press = newTime ? timestamp : now
            if (newCount && delta >= 2) || press - lastPress < 0.85 {
                activeUntil = now + 1.6
            }
            lastPress = press
        }
        sampled = now
        count = current
        return now < activeUntil
    }
}

let owner = getppid()
var burst = TypingBurst(
    count: CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown),
    now: ProcessInfo.processInfo.systemUptime)
var active = false
var lastSent = -Double.infinity
while getppid() == owner {
    let now = ProcessInfo.processInfo.systemUptime
    let next = burst.update(
        count: CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown),
        age: CGEventSource.secondsSinceLastEventType(.combinedSessionState, eventType: .keyDown),
        now: now)
    // Reannounce a sustained burst in case the overlay was loading at its start.
    if next != active || (next && now - lastSent >= 0.75) {
        active = next
        lastSent = now
        print(active ? "1" : "0")
        fflush(stdout)
    }
    usleep(200_000)
}
