import { nanoid } from "nanoid"

const GUEST_SESSIONS_KEY = "poromodo_guest_sessions"
const GUEST_CTA_DISMISSED_KEY = "poromodo_guest_cta_dismissed"
const GUEST_SOUNDS_KEY = "poromodo-guest-sounds"

export interface GuestSession {
  id: string
  type: "work" | "short_break" | "long_break"
  durationMinutes: number
  startedAt: string
  completedAt: string | null
  completed: boolean
  taskId: string | null
  tagId: string | null
}

export function getGuestSessions(): GuestSession[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(GUEST_SESSIONS_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function saveGuestSession(session: {
  type: "work" | "short_break" | "long_break"
  durationMinutes: number
  taskId?: string | null
  tagId?: string | null
}): GuestSession {
  const entry: GuestSession = {
    id: nanoid(),
    type: session.type,
    durationMinutes: session.durationMinutes,
    startedAt: new Date().toISOString(),
    completedAt: null,
    completed: false,
    taskId: session.taskId ?? null,
    tagId: session.tagId ?? null,
  }
  const sessions = getGuestSessions()
  sessions.push(entry)
  localStorage.setItem(GUEST_SESSIONS_KEY, JSON.stringify(sessions))
  return entry
}

export function completeGuestSession(id: string): void {
  const sessions = getGuestSessions()
  const idx = sessions.findIndex(s => s.id === id)
  if (idx !== -1) {
    sessions[idx].completed = true
    sessions[idx].completedAt = new Date().toISOString()
    localStorage.setItem(GUEST_SESSIONS_KEY, JSON.stringify(sessions))
  }
}

export function getGuestCompletedCount(): number {
  return getGuestSessions().filter(s => s.completed && s.type === "work").length
}

export function clearGuestData(): void {
  localStorage.removeItem(GUEST_SESSIONS_KEY)
  localStorage.removeItem(GUEST_CTA_DISMISSED_KEY)
  localStorage.removeItem(GUEST_SOUNDS_KEY)
}

export function getGuestSoundSettings(): Record<string, unknown> | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(GUEST_SOUNDS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function isGuestCtaDismissed(): boolean {
  if (typeof window === "undefined") return true
  return localStorage.getItem(GUEST_CTA_DISMISSED_KEY) === "true"
}

export function dismissGuestCta(): void {
  localStorage.setItem(GUEST_CTA_DISMISSED_KEY, "true")
}
