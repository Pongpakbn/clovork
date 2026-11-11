import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { renderHook } from "@testing-library/react"
import { useKeyboardShortcuts } from "@/hooks/use-keyboard-shortcuts"

function setup() {
  const handlers = {
    onStart: vi.fn(),
    onReset: vi.fn(),
    onSkip: vi.fn(),
    onToggleFullscreen: vi.fn(),
    onToggleMute: vi.fn(),
  }
  const { unmount } = renderHook(() => useKeyboardShortcuts(handlers))
  return { handlers, unmount }
}

function press(init: KeyboardEventInit, target: EventTarget = document.body) {
  const ev = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(ev)
  return ev
}

describe("useKeyboardShortcuts", () => {
  beforeEach(() => { document.body.innerHTML = "" })
  afterEach(() => { document.body.innerHTML = "" })

  it("maps space/r/s/f to their handlers", () => {
    const { handlers, unmount } = setup()
    press({ key: " ", code: "Space" })
    press({ key: "r", code: "KeyR" })
    press({ key: "s", code: "KeyS" })
    press({ key: "F", code: "KeyF" })
    expect(handlers.onStart).toHaveBeenCalledTimes(1)
    expect(handlers.onReset).toHaveBeenCalledTimes(1)
    expect(handlers.onSkip).toHaveBeenCalledTimes(1)
    expect(handlers.onToggleFullscreen).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("maps m to mute", () => {
    const { handlers, unmount } = setup()
    press({ key: "m", code: "KeyM" })
    expect(handlers.onToggleMute).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("stays live inside Focus Mode (a dialog that opts in) but not other dialogs", () => {
    const { handlers, unmount } = setup()
    const focus = document.createElement("div")
    focus.setAttribute("role", "dialog")
    focus.setAttribute("data-allow-shortcuts", "")
    focus.tabIndex = -1
    const other = document.createElement("div")
    other.setAttribute("role", "dialog")
    other.tabIndex = -1
    document.body.append(focus, other)
    press({ key: " ", code: "Space" }, focus)
    press({ key: " ", code: "Space" }, other)
    expect(handlers.onStart).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("still works on a Thai layout, where e.key is a Thai character", () => {
    const { handlers, unmount } = setup()
    press({ key: "พ", code: "KeyR" })
    press({ key: "ห", code: "KeyS" })
    expect(handlers.onReset).toHaveBeenCalledTimes(1)
    expect(handlers.onSkip).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("ignores browser combos (Ctrl/Cmd/Alt)", () => {
    const { handlers, unmount } = setup()
    press({ key: "r", code: "KeyR", ctrlKey: true })
    press({ key: "f", code: "KeyF", metaKey: true })
    press({ key: "s", code: "KeyS", altKey: true })
    expect(handlers.onReset).not.toHaveBeenCalled()
    expect(handlers.onToggleFullscreen).not.toHaveBeenCalled()
    expect(handlers.onSkip).not.toHaveBeenCalled()
    unmount()
  })

  it("stays out of the way inside inputs and dialogs", () => {
    const { handlers, unmount } = setup()
    const input = document.createElement("input")
    const dialog = document.createElement("div")
    dialog.setAttribute("role", "dialog")
    const inner = document.createElement("span")
    dialog.appendChild(inner)
    document.body.append(input, dialog)
    press({ key: "r", code: "KeyR" }, input)
    press({ key: "r", code: "KeyR" }, inner)
    expect(handlers.onReset).not.toHaveBeenCalled()
    unmount()
  })

  it("leaves Space to a focused button but not letter keys", () => {
    const { handlers, unmount } = setup()
    const button = document.createElement("button")
    document.body.appendChild(button)
    const space = press({ key: " ", code: "Space" }, button)
    expect(handlers.onStart).not.toHaveBeenCalled()
    expect(space.defaultPrevented).toBe(false)
    press({ key: "r", code: "KeyR" }, button)
    expect(handlers.onReset).toHaveBeenCalledTimes(1)
    unmount()
  })

  it("removes its listener on unmount", () => {
    const { handlers, unmount } = setup()
    unmount()
    press({ key: "r", code: "KeyR" })
    expect(handlers.onReset).not.toHaveBeenCalled()
  })
})
