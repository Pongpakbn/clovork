import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { render, screen, fireEvent, cleanup } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Onboarding, isOnboarded } from "@/components/onboarding"
import { KEYS } from "@/lib/store/storage"

function renderOnboarding(onComplete: () => void = () => {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  })
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  }
  return render(<Onboarding onComplete={onComplete} />, { wrapper: Wrapper })
}

describe("Onboarding", () => {
  beforeEach(() => {
    localStorage.clear()
  })
  // vitest.config has no `globals: true`, so RTL's auto-cleanup never
  // registers — unmount manually between tests
  afterEach(() => {
    cleanup()
  })

  it("marks onboarding done and calls onComplete when skipped", () => {
    const onComplete = vi.fn()
    renderOnboarding(onComplete)

    fireEvent.click(screen.getByText("Skip"))

    expect(onComplete).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem(KEYS.onboarded)).toBe("true")
    expect(isOnboarded()).toBe(true)
  })

  it("the 50/10 preset sets the same four values as Deep Work in settings", () => {
    renderOnboarding()
    for (let i = 0; i < 3; i++) {
      fireEvent.click(screen.getByText(i < 2 ? "Next" : "Maybe Later"))
    }
    fireEvent.click(screen.getByText("50/10 Deep"))
    fireEvent.click(screen.getByText(/Let.s go/))
    const saved = JSON.parse(localStorage.getItem(KEYS.settings) ?? "{}")
    expect(saved).toMatchObject({
      workDuration: 50, shortBreakDuration: 10, longBreakDuration: 20, sessionsBeforeLongBreak: 2,
    })
  })

  it("still calls onComplete when storage is blocked (quota write throws)", () => {
    const onComplete = vi.fn()
    const spy = vi
      .spyOn(localStorage, "setItem")
      .mockImplementation(() => { throw new Error("QuotaExceededError") })

    try {
      renderOnboarding(onComplete)
      // With storage blocked the user must not be trapped behind the tour —
      // Skip has to dismiss the dialog regardless of the failed write.
      fireEvent.click(screen.getByText("Skip"))
      expect(onComplete).toHaveBeenCalledTimes(1)
    } finally {
      spy.mockRestore()
    }
  })
})
