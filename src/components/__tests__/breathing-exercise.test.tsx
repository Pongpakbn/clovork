import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { BreathingExercise } from "@/components/timer/breathing-exercise"
import { playAlarm, playBreathCue } from "@/lib/audio"
import { KEYS } from "@/lib/store/storage"

vi.mock("@/lib/audio", async importOriginal => ({
  ...(await importOriginal<typeof import("@/lib/audio")>()),
  playAlarm: vi.fn().mockResolvedValue(undefined),
  playBreathCue: vi.fn().mockResolvedValue(undefined),
}))

describe("BreathingExercise", () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it("resumes the remaining phase without subtracting elapsed time twice", () => {
    render(<BreathingExercise />)
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    act(() => { vi.advanceTimersByTime(2000) })
    expect(screen.getByText("2")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Pause$/ }))
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(screen.getByText("2")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Resume" }))
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole("status")).toHaveTextContent("Breathe in")
    expect(screen.getByText("1")).toBeInTheDocument()
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole("status")).toHaveTextContent("Hold gently")
    expect(screen.getByText("7")).toBeInTheDocument()
  })

  it("finishes the selected number of rounds once and can start again", () => {
    const onComplete = vi.fn()
    render(<BreathingExercise totalCycles={2} onComplete={onComplete} />)
    expect(screen.getByText("0m 38s · 2 rounds")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    act(() => { vi.advanceTimersByTime(19_000) })
    expect(screen.getByText("Round 2 of 2")).toBeInTheDocument()
    expect(onComplete).not.toHaveBeenCalled()
    act(() => { vi.advanceTimersByTime(19_000) })
    expect(screen.getByRole("status")).toHaveTextContent("Nicely done")
    expect(screen.getByText("2 rounds complete")).toBeInTheDocument()
    expect(onComplete).toHaveBeenCalledTimes(1)
    act(() => { vi.advanceTimersByTime(10_000) })
    expect(onComplete).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Breathe again" }))
    expect(screen.getByText("Round 1 of 2")).toBeInTheDocument()
  })

  it("rings the closing gong at the alert volume", () => {
    localStorage.setItem(KEYS.settings, JSON.stringify({ alarmVolume: 30 }))
    render(<BreathingExercise totalCycles={1} />)
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    act(() => { vi.advanceTimersByTime(19_000) })
    expect(playAlarm).toHaveBeenCalledWith("gong", 0.3)
  })

  it("can turn off phase cues and the completion sound", () => {
    render(<BreathingExercise totalCycles={1} />)
    fireEvent.click(screen.getByRole("button", { name: "Sound cues" }))
    expect(screen.getByRole("button", { name: "Sound cues" })).toHaveAttribute("aria-pressed", "false")
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    act(() => { vi.advanceTimersByTime(19_000) })
    expect(playBreathCue).not.toHaveBeenCalled()
    expect(playAlarm).not.toHaveBeenCalled()
  })

  it("reset returns to the ready state without completing the exercise", () => {
    const onComplete = vi.fn()
    render(<BreathingExercise onComplete={onComplete} />)
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    act(() => { vi.advanceTimersByTime(5000) })
    fireEvent.click(screen.getByRole("button", { name: "Reset breathing" }))
    act(() => { vi.advanceTimersByTime(100_000) })
    expect(screen.getByRole("status")).toHaveTextContent("Ready when you are")
    expect(screen.getByRole("button", { name: "Begin breathing" })).toBeInTheDocument()
    expect(onComplete).not.toHaveBeenCalled()
  })

  it("stops running when the dialog is closed", () => {
    const onComplete = vi.fn()
    const view = render(<BreathingExercise onComplete={onComplete} />)
    fireEvent.click(screen.getByRole("button", { name: "Begin breathing" }))
    view.unmount()
    act(() => { vi.advanceTimersByTime(100_000) })
    expect(onComplete).not.toHaveBeenCalled()
    expect(playBreathCue).toHaveBeenCalledTimes(1)
  })
})
