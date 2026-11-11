import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { FocusMode } from "@/components/timer/focus-mode"

function renderFocusMode() {
  return render(
    <FocusMode
      open
      onClose={vi.fn()}
      timeRemaining={1500}
      totalTime={1500}
      mode="work"
      isRunning={false}
      backgroundId="none"
      onStart={vi.fn()}
      onPause={vi.fn()}
      onReset={vi.fn()}
      onSkip={vi.fn()}
    />,
  )
}

describe("FocusMode", () => {
  it("focuses the overlay itself on open, so Space reaches the timer shortcut", () => {
    renderFocusMode()
    const dialog = screen.getByRole("dialog", { name: "Focus mode" })
    // Not the first button ("Exit Focus Mode"), which would swallow Space
    expect(document.activeElement).toBe(dialog)
    expect(dialog.hasAttribute("data-allow-shortcuts")).toBe(true)
  })
})
