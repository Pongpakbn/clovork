"use client"

import { useEffect } from "react"

export function useIdleReminder(isRunning: boolean, enabled: boolean | undefined) {
  useEffect(() => {
    if (isRunning) return
    if (enabled === false) return

    let idleTimer: ReturnType<typeof setTimeout>
    let repeatTimer: ReturnType<typeof setInterval>
    let activityDetected = false

    const sendNotification = () => {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Ready to focus?", {
          body: "You've been idle for a while. Start a pomodoro session!",
          icon: "/icon.svg",
          tag: "poromodo-idle",
        })
      }
    }

    const scheduleIdleReminder = () => {
      activityDetected = false
      idleTimer = setTimeout(() => {
        if (!activityDetected) {
          sendNotification()
          repeatTimer = setInterval(() => {
            if (!activityDetected) sendNotification()
            activityDetected = false
          }, 10 * 60 * 1000)
        }
      }, 5 * 60 * 1000)
    }

    const resetIdle = () => {
      activityDetected = true
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      scheduleIdleReminder()
    }

    scheduleIdleReminder()

    const events = ["mousemove", "keydown", "mousedown", "touchstart", "scroll"] as const
    events.forEach(e => window.addEventListener(e, resetIdle, { passive: true }))

    return () => {
      clearTimeout(idleTimer)
      clearInterval(repeatTimer)
      events.forEach(e => window.removeEventListener(e, resetIdle))
    }
  }, [isRunning, enabled])
}
