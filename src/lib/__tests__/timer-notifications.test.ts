import { describe, it, expect, vi, afterEach } from "vitest"
import { sendNotification } from "@/lib/timer-notifications"

function stubNotification(permission: NotificationPermission, ctor: (...a: unknown[]) => void) {
  const N = vi.fn(ctor) as unknown as typeof Notification
  ;(N as unknown as { permission: NotificationPermission }).permission = permission
  vi.stubGlobal("Notification", N)
  return N as unknown as ReturnType<typeof vi.fn>
}

describe("sendNotification", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("does nothing unless permission is granted", () => {
    const N = stubNotification("default", () => {})
    sendNotification("t", "b")
    expect(N).not.toHaveBeenCalled()
  })

  it("creates a Notification with the tag and body when granted", () => {
    const N = stubNotification("granted", () => {})
    sendNotification("Done", "Nice work", "my-tag")
    expect(N).toHaveBeenCalledWith("Done", expect.objectContaining({ body: "Nice work", tag: "my-tag" }))
  })

  it("falls back to the service worker when the constructor throws", async () => {
    stubNotification("granted", () => { throw new TypeError("Illegal constructor") })
    const showNotification = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal("navigator", { ...navigator, serviceWorker: { ready: Promise.resolve({ showNotification }) } })
    sendNotification("Done", "Nice work")
    await vi.waitFor(() => expect(showNotification).toHaveBeenCalledTimes(1))
    expect(showNotification).toHaveBeenCalledWith("Done", expect.objectContaining({ body: "Nice work", data: { url: "/timer" } }))
  })

  it("swallows a failing fallback instead of throwing", () => {
    stubNotification("granted", () => { throw new TypeError("Illegal constructor") })
    vi.stubGlobal("navigator", { ...navigator, serviceWorker: undefined })
    expect(() => sendNotification("a", "b")).not.toThrow()
  })
})
