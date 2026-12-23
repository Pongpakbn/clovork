import { describe, it, expect, afterEach, vi } from "vitest"
import { render, cleanup, fireEvent, screen } from "@testing-library/react"
import { FlipTimer } from "@/components/timer/flip-timer"
import { TimerDisplay } from "@/components/timer/timer-display"

const digitCards = (c: HTMLElement) => c.querySelectorAll(".relative.shrink-0")
const shownDigits = (c: HTMLElement) =>
  // Each card shows its value in the static top half (first span)
  Array.from(digitCards(c)).map(card => card.querySelector("span")?.textContent).join("")

describe("FlipTimer", () => {
  afterEach(() => cleanup())

  it("shows MM:SS as four flaps", () => {
    const { container } = render(<FlipTimer timeRemaining={25 * 60} mode="work" onModeChange={vi.fn()} />)
    expect(digitCards(container)).toHaveLength(4)
    expect(shownDigits(container)).toBe("2500")
  })

  it("shows every minute digit past 99 minutes", () => {
    const { container } = render(<FlipTimer timeRemaining={120 * 60 + 5} mode="work" onModeChange={vi.fn()} />)
    expect(digitCards(container)).toHaveLength(5)
    expect(shownDigits(container)).toBe("12005")
  })
})

describe("mode picker", () => {
  afterEach(cleanup)

  it.each([
    ["work", "Focus Time"],
    ["short_break", "Short Break"],
    ["long_break", "Long Break"],
  ] as const)("both clock styles name the %s mode", (mode, label) => {
    const { getAllByText } = render(
      <>
        <FlipTimer timeRemaining={60} mode={mode} onModeChange={vi.fn()} />
        <TimerDisplay timeRemaining={60} mode={mode} onModeChange={vi.fn()} />
      </>,
    )
    expect(getAllByText(label)).toHaveLength(2)
  })

  it("picks another mode, and leaves the run alone when the current one is picked", () => {
    const onModeChange = vi.fn()
    render(<TimerDisplay timeRemaining={60} mode="long_break" onModeChange={onModeChange} />)

    fireEvent.click(screen.getByRole("button", { name: "Long Break" }))
    fireEvent.click(screen.getByRole("button", { name: "Long Break", pressed: true }))
    expect(onModeChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Long Break" }))
    fireEvent.click(screen.getByRole("button", { name: "Focus Time" }))
    expect(onModeChange).toHaveBeenCalledExactlyOnceWith("work")
    expect(screen.queryByRole("button", { name: "Short Break" })).not.toBeInTheDocument()
  })
})
