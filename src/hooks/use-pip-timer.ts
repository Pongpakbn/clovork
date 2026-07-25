"use client"

import { useState, useEffect, useCallback, useRef } from "react"

type TimerMode = "work" | "short_break" | "long_break"

interface UsePipTimerProps {
  timeRemaining: number
  mode: TimerMode
  isRunning: boolean
  taskTitle?: string | null
  backgroundUrl?: string | null
  onStart: () => void
  onPause: () => void
  onReset: () => void
  onSkip: () => void
}

const MODE_LABELS: Record<TimerMode, string> = {
  work: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
}

function getModeColor(mode: TimerMode): string {
  switch (mode) {
    case "work": return "#ef4444"
    case "short_break": return "#22c55e"
    case "long_break": return "#3b82f6"
  }
}

function buildPipHTML(isLight: boolean): HTMLDivElement {
  const root = document.createElement("div")
  root.id = "pip-root"
  const bgColor = isLight ? "#ffffff" : "#09090b"
  const fgColor = isLight ? "#0a0a0a" : "#fafafa"
  const overlayColor = isLight ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)"
  const mutedColor = isLight ? "#737373" : "#a1a1aa"
  const borderColor = isLight ? "#e5e5e5" : "#27272a"
  root.innerHTML = `
    <div id="pip-container" style="
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 100vh; width: 100vw; background: ${bgColor}; color: ${fgColor};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      padding: 12px; box-sizing: border-box; user-select: none;
      position: relative; overflow: hidden;
    ">
      <div id="pip-bg" style="
        position: absolute; inset: 0; width: 100%; height: 100%;
        background-size: cover; background-position: center;
        opacity: 0; transition: opacity 0.6s ease;
      "></div>
      <div style="position: absolute; inset: 0; background: ${overlayColor};"></div>
      <div style="position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%;">
        <div id="pip-task" style="font-size: 11px; color: ${mutedColor}; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-bottom: 4px;"></div>
        <div id="pip-mode" style="font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;"></div>
        <div id="pip-time" style="font-size: 48px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1;"></div>
        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button id="pip-play-pause" style="
            background: #ef4444; color: white; border: none; border-radius: 9999px;
            padding: 8px 20px; font-size: 13px; font-weight: 600; cursor: pointer;
            display: flex; align-items: center; gap: 6px;
          "></button>
          <button id="pip-reset" style="
            background: transparent; color: ${mutedColor}; border: 1px solid ${borderColor};
            border-radius: 9999px; padding: 8px 14px; font-size: 13px; cursor: pointer;
          ">&#8635;</button>
        </div>
      </div>
    </div>
  `
  return root
}

export function usePipTimer({
  timeRemaining,
  mode,
  isRunning,
  taskTitle,
  backgroundUrl,
  onStart,
  onPause,
  onReset,
}: UsePipTimerProps) {
  const [isPipOpen, setIsPipOpen] = useState(false)
  // Initialized to false so SSR and the first client render agree; resolved to
  // the real browser capability after mount to avoid a hydration mismatch on
  // the Picture-in-Picture button (which is gated on this value).
  const [isSupported, setIsSupported] = useState(false)
  const pipWindowRef = useRef<Window | null>(null)
  const prevBgRef = useRef<string | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- capability is a client-only constant read once on mount to avoid a hydration mismatch
    setIsSupported("documentPictureInPicture" in window)
  }, [])

  const closePip = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close()
    }
    pipWindowRef.current = null
    setIsPipOpen(false)
  }, [])

  const openPip = useCallback(async () => {
    const api = (window as unknown as { documentPictureInPicture?: { requestWindow: (opts: { width: number; height: number }) => Promise<Window> } }).documentPictureInPicture
    if (!api) return

    try {
      const pip = await api.requestWindow({ width: 300, height: 180 })
      pipWindowRef.current = pip

      const isLight = !document.documentElement.classList.contains("dark")
      const root = buildPipHTML(isLight)
      pip.document.body.appendChild(root)
      pip.document.body.style.margin = "0"
      pip.document.body.style.overflow = "hidden"

      pip.document.getElementById("pip-play-pause")?.addEventListener("click", () => {
        const running = pipWindowRef.current?.document.getElementById("pip-play-pause")?.dataset.running === "true"
        if (running) onPause()
        else onStart()
      })
      pip.document.getElementById("pip-reset")?.addEventListener("click", onReset)

      pip.addEventListener("pagehide", () => {
        pipWindowRef.current = null
        setIsPipOpen(false)
      })

      setIsPipOpen(true)
    } catch {
      // User denied or unsupported
    }
  }, [onStart, onPause, onReset])

  const togglePip = useCallback(() => {
    if (isPipOpen) closePip()
    else openPip()
  }, [isPipOpen, closePip, openPip])

  // Sync background — preload image, fade in only when loaded
  useEffect(() => {
    if (backgroundUrl === prevBgRef.current) return
    prevBgRef.current = backgroundUrl ?? null

    const bg = pipWindowRef.current?.document?.getElementById("pip-bg")
    if (!bg) return

    if (!backgroundUrl) {
      bg.style.opacity = "0"
      return
    }

    // Preload in PiP window to avoid flicker
    const img = pipWindowRef.current?.document?.createElement("img")
    if (!img) return
    img.onload = () => {
      bg.style.backgroundImage = `url(${backgroundUrl})`
      bg.style.opacity = "0.3"
    }
    img.onerror = () => {
      bg.style.opacity = "0"
    }
    img.src = backgroundUrl
  }, [backgroundUrl])

  // Sync state to PiP window
  useEffect(() => {
    const doc = pipWindowRef.current?.document
    if (!doc) return

    const minutes = Math.floor(timeRemaining / 60)
    const seconds = timeRemaining % 60
    const timeEl = doc.getElementById("pip-time")
    if (timeEl) {
      timeEl.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
      timeEl.style.color = getModeColor(mode)
    }

    const modeEl = doc.getElementById("pip-mode")
    if (modeEl) {
      modeEl.textContent = MODE_LABELS[mode]
      modeEl.style.color = getModeColor(mode)
    }

    const taskEl = doc.getElementById("pip-task")
    if (taskEl) taskEl.textContent = taskTitle ?? ""

    const btn = doc.getElementById("pip-play-pause")
    if (btn) {
      btn.innerHTML = isRunning ? "&#9646;&#9646; Pause" : "&#9654; Start"
      btn.style.background = isRunning
        ? (document.documentElement.classList.contains("dark") ? "#27272a" : "#e5e5e5")
        : getModeColor(mode)
      btn.dataset.running = String(isRunning)
    }
  }, [timeRemaining, mode, isRunning, taskTitle])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close()
      }
    }
  }, [])

  return { isPipOpen, togglePip, isSupported }
}
