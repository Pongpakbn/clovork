"use client"

import { useEffect } from "react"
import { sendNotification } from "@/lib/timer-notifications"

const MAX_REMINDERS = 3

export function useIdleReminder(isRunning: boolean, enabled: boolean | undefined) {
  useEffect(() => {
    if (isRunning) return
    if (enabled !== true) return

    let idleTimer: ReturnType<typeof setTimeout>
    let repeatTimer: ReturnType<typeof setInterval>
    let sent = 0

    // Capped: a tab left open overnight must not nudge every 10 minutes
    // until morning — after the first reminder and two repeats it goes quiet
    // until the next activity.
    const notify = () => {
      if (sent >= MAX_REMINDERS) {
        clearInterval(repeatTimer)
        return
      }
      sent += 1
      sendNotification("Ready to focus?", "You've been idle for a while. Start a pomodoro session!", "clovork-idle")
    }

    // Arm the idle clock: after 5 quiet minutes, nudge, then repeat every
    // 10 minutes until activity arrives (or the cap is hit).
    const arm = () => {
      sent = 0
      idleTimer = setTimeout(() => {
        notify()
        repeatTimer = setInterval(notify, 10 * 60 * 1000)
      }, 5 * 60 * 1000)
    }

    // Any activity cancels the pending reminder and re-arms the idle clock.
    const resetIdle = () => {
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      arm()
    }

    arm()

    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"] as const
    events.forEach(e => window.addEventListener(e, resetIdle, { passive: true }))

    return () => {
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      events.forEach(e => window.removeEventListener(e, resetIdle))
    }
  }, [isRunning, enabled])
}
