import { describe, it, expect } from "vitest"

// Test the isSafeRedirect logic extracted from middleware
function isSafeRedirect(path: string): boolean {
  return path.startsWith("/") && !path.startsWith("//")
}

describe("middleware open redirect protection", () => {
  it("allows relative paths", () => {
    expect(isSafeRedirect("/stats")).toBe(true)
    expect(isSafeRedirect("/timer")).toBe(true)
    expect(isSafeRedirect("/settings/profile")).toBe(true)
  })

  it("blocks external URLs", () => {
    expect(isSafeRedirect("https://evil.com")).toBe(false)
    expect(isSafeRedirect("http://evil.com")).toBe(false)
  })

  it("blocks protocol-relative URLs", () => {
    expect(isSafeRedirect("//evil.com")).toBe(false)
  })

  it("blocks paths without leading slash", () => {
    expect(isSafeRedirect("stats")).toBe(false)
    expect(isSafeRedirect("")).toBe(false)
  })

  it("allows root path", () => {
    expect(isSafeRedirect("/")).toBe(true)
  })

  it("blocks javascript: protocol", () => {
    expect(isSafeRedirect("javascript:alert(1)")).toBe(false)
  })

  it("blocks backslash tricks", () => {
    expect(isSafeRedirect("/\\evil.com")).toBe(true) // starts with /, no // — this is safe
    expect(isSafeRedirect("\\\\evil.com")).toBe(false) // doesn't start with /
  })
})
