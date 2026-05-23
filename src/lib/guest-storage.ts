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

// ── Per-tab bookkeeping ──
let lastWrittenSessions: GuestSession[] = []

// ── Listener management ──
type GuestChangeCallback = (sessions: GuestSession[]) => void
const listeners = new Set<GuestChangeCallback>()

/** Subscribe to guest session changes from other tabs.
 *  Returns an unsubscribe function — callers MUST call it on cleanup. */
export function onGuestStorageChange(callback: GuestChangeCallback): () => void {
  listeners.add(callback)
  return () => { listeners.delete(callback) }
}

function notifyListeners(sessions: GuestSession[]) {
  for (const cb of [...listeners]) {
    try { cb(sessions) } catch { /* swallow */ }
  }
}

// ── Per-entry validation ──

function isValidGuestSession(entry: unknown): entry is GuestSession {
  if (typeof entry !== "object" || entry === null) return false
  const s = entry as Record<string, unknown>
  return (
    typeof s.id === "string" && s.id.length > 0 &&
    (s.type === "work" || s.type === "short_break" || s.type === "long_break") &&
    typeof s.durationMinutes === "number" && s.durationMinutes > 0 &&
    typeof s.startedAt === "string" && s.startedAt.length > 0
  )
}

/** Parse and validate JSON into GuestSession[].
 *  Malformed entries are filtered out. Returns null on unrecoverable error. */
function parseSessionsSafe(raw: string): GuestSession[] | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return null
    const valid = parsed.filter(isValidGuestSession)
    if (valid.length === 0 && parsed.length > 0) return null
    return valid
  } catch {
    return null
  }
}

// ── Core read/write with last-written tracking ──

function readSessions(): GuestSession[] {
  if (typeof window === "undefined") return []
  const raw = localStorage.getItem(GUEST_SESSIONS_KEY)
  if (!raw) return []
  return parseSessionsSafe(raw) ?? []
}

function writeSessions(sessions: GuestSession[]): void {
  lastWrittenSessions = sessions
  localStorage.setItem(GUEST_SESSIONS_KEY, JSON.stringify(sessions))
}

// ── Merge: only adds IDs, never removes → guarantees convergence ──

function mergeSessions(local: GuestSession[], remote: GuestSession[]): GuestSession[] {
  const map = new Map<string, GuestSession>()
  for (const s of local) map.set(s.id, s)

  let changed = false
  for (const r of remote) {
    const existing = map.get(r.id)
    if (!existing) {
      map.set(r.id, r)
      changed = true
    } else {
      const localCompleted = existing.completedAt ?? ""
      const remoteCompleted = r.completedAt ?? ""
      if (remoteCompleted > localCompleted) {
        map.set(r.id, r)
        changed = true
      }
    }
  }
  return changed ? Array.from(map.values()) : local
}

// ── Storage event listener (fires in all tabs EXCEPT the writer) ──
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== GUEST_SESSIONS_KEY) return

    if (!e.newValue) {
      lastWrittenSessions = []
      notifyListeners([])
      return
    }

    const remoteSessions = parseSessionsSafe(e.newValue)
    if (!remoteSessions) return

    const remoteIds = new Set(remoteSessions.map(s => s.id))
    const ourMissing = lastWrittenSessions.filter(s => !remoteIds.has(s.id))

    if (ourMissing.length > 0) {
      const merged = mergeSessions(remoteSessions, ourMissing)
      writeSessions(merged)
      notifyListeners(merged)
    } else {
      lastWrittenSessions = remoteSessions
      notifyListeners(remoteSessions)
    }
  })
}

// ── Public API ──

export function getGuestSessions(): GuestSession[] {
  const sessions = readSessions()
  lastWrittenSessions = sessions
  return sessions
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
  writeSessions(sessions)
  return entry
}

export function completeGuestSession(id: string): void {
  const sessions = getGuestSessions()
  const idx = sessions.findIndex(s => s.id === id)
  if (idx !== -1) {
    sessions[idx].completed = true
    sessions[idx].completedAt = new Date().toISOString()
    writeSessions(sessions)
  }
}

export function abandonGuestSession(id: string): void {
  const sessions = getGuestSessions().filter(s => s.id !== id)
  writeSessions(sessions)
}

export function getGuestCompletedCount(): number {
  return getGuestSessions().filter(s => s.completed && s.type === "work").length
}

export function clearGuestData(): void {
  localStorage.removeItem(GUEST_SESSIONS_KEY)
  localStorage.removeItem(GUEST_CTA_DISMISSED_KEY)
  localStorage.removeItem(GUEST_SOUNDS_KEY)
  lastWrittenSessions = []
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
