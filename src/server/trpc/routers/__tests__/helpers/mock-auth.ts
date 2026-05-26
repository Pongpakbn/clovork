import { vi } from "vitest"

export function mockAuth() {
  vi.mock("@/server/auth/auth", () => ({
    auth: vi.fn().mockResolvedValue(null),
    handlers: { GET: vi.fn(), POST: vi.fn() },
    signIn: vi.fn(),
    signOut: vi.fn(),
  }))
}
