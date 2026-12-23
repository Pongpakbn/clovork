import { afterEach, describe, it, expect, vi } from "vitest"
import { cleanup, render, screen } from "@testing-library/react"
import { FocusMode } from "@/components/timer/focus-mode"

function renderFocusMode(displayStyle: "circle" | "flip" = "circle") {
  return render(
    <FocusMode
      open
      onClose={vi.fn()}
      timeRemaining={1500}
      totalTime={1500}
      mode="work"
      onModeChange={vi.fn()}
      isRunning={false}
      displayStyle={displayStyle}
      completedSessions={3}
      backgroundId="none"
      onStart={vi.fn()}
      onPause={vi.fn()}
      onReset={vi.fn()}
      onSkip={vi.fn()}
    />,
  )
}

describe("FocusMode", () => {
  afterEach(cleanup)

  it("keeps the selected circle face instead of switching to the flip clock", () => {
    renderFocusMode("circle")
    expect(screen.getByText("25:00")).toBeVisible()
    expect(screen.getByText(/minutes? remaining/)).toBeInTheDocument() // the circle face's readout
    expect(screen.getByText(/focus sessions completed/)).toHaveTextContent("Today: 3 focus sessions completed")
  })

  it("keeps the flip clock when that face is selected", () => {
    renderFocusMode("flip")
    expect(screen.getByText("Focus Time")).toBeVisible()
    expect(screen.queryByText("25:00")).not.toBeInTheDocument()
  })

  it("focuses the overlay itself on open, so Space reaches the timer shortcut", () => {
    renderFocusMode()
    const dialog = screen.getByRole("dialog", { name: "Focus mode" })
    // Not the first button ("Exit Focus Mode"), which would swallow Space
    expect(document.activeElement).toBe(dialog)
    expect(dialog.hasAttribute("data-allow-shortcuts")).toBe(true)
  })
})
