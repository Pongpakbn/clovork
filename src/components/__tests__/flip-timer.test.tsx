import { describe, it, expect, afterEach } from "vitest"
import { render, cleanup } from "@testing-library/react"
import { FlipTimer } from "@/components/timer/flip-timer"

const digitCards = (c: HTMLElement) => c.querySelectorAll(".relative.shrink-0")
const shownDigits = (c: HTMLElement) =>
  // Each card shows its value in the static top half (first span)
  Array.from(digitCards(c)).map(card => card.querySelector("span")?.textContent).join("")

describe("FlipTimer", () => {
  afterEach(() => cleanup())

  it("shows MM:SS as four flaps", () => {
    const { container } = render(<FlipTimer timeRemaining={25 * 60} mode="work" />)
    expect(digitCards(container)).toHaveLength(4)
    expect(shownDigits(container)).toBe("2500")
  })

  it("shows every minute digit past 99 minutes", () => {
    const { container } = render(<FlipTimer timeRemaining={120 * 60 + 5} mode="work" />)
    expect(digitCards(container)).toHaveLength(5)
    expect(shownDigits(container)).toBe("12005")
  })
})
