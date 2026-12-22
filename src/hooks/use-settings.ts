"use client"

import { useReducer, useEffect, useRef, useCallback, useMemo, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import type { AlarmType } from "@/lib/audio"
import type { MascotType } from "@/lib/mascots"
import type { TimerThemeType } from "@/lib/themes"
import type { PlayerSkin } from "@/lib/store/types"
import { DEFAULT_SETTINGS } from "@/lib/defaults"
import { isUnsupportedShareUrl, isValidHttpUrl } from "@/lib/media-url"
import { MAX_UPLOAD_BYTES, addUpload, deleteUpload } from "@/lib/media-blob-store"
import { SHUFFLE_ID, type ShuffleSource } from "@/lib/backgrounds"
import { db, qk, useSettingsQuery, type Settings } from "@/lib/store"

export type SoundKey = "rain" | "cafe" | "fire" | "lofi" | "youtube"

type Action =
  | { type: "SYNC"; payload: Settings }
  | { type: "SET"; key: keyof Settings; value: Settings[keyof Settings] }

function reducer(state: Settings, action: Action): Settings {
  if (action.type === "SYNC") return { ...state, ...action.payload }
  return { ...state, [action.key]: action.value }
}

// Only used when IndexedDB is unavailable and the upload falls back to localStorage.
const LEGACY_UPLOAD_BYTES = 1.5 * 1024 * 1024

// What the file picker offers; checked again here because it can be bypassed.
const UPLOAD_TYPES = /^(image\/.+|video\/(mp4|webm))$/

const readAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error("Failed to read file"))
    reader.readAsDataURL(file)
  })

const STORAGE_FULL_HINT =
  "Browser storage is full or unavailable — changes apply for this session only."

export function useSettings() {
  const qc = useQueryClient()
  const { data: settings } = useSettingsQuery()

  const persist = useCallback((patch: Partial<Settings>): boolean => {
    try {
      db.updateSettings(patch)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save settings", {
        description: STORAGE_FULL_HINT,
      })
      return false
    }
    qc.invalidateQueries({ queryKey: qk.settings })
    return true
  }, [qc])

  const [state, dispatch] = useReducer(reducer, DEFAULT_SETTINGS)

  const [customUrlInput, setCustomUrlInput] = useState("")
  const [customMascotUrlInput, setCustomMascotUrlInput] = useState("")
  const [isUploading, setIsUploading] = useState(false)

  // Keep the local reducer mirroring the query data on every change — not
  // just the first load — so sibling useSettings() instances (settings UI,
  // sound mixer, ambient-sound effect) never act on a stale snapshot.
  const syncedInputsRef = useRef(false)
  useEffect(() => {
    if (!settings) return
    dispatch({ type: "SYNC", payload: settings })
    if (!syncedInputsRef.current) {
      syncedInputsRef.current = true
      // An upload isn't a pasteable link — keep the data URL out of the input
      const bg = settings.customBackgroundUrl ?? ""
      setCustomUrlInput(bg.startsWith("data:") ? "" : bg)
      setCustomMascotUrlInput(settings.customMascotUrl ?? "")
    }
  }, [settings])

  const set = useCallback(<K extends keyof Settings>(key: K, value: Settings[K]) => {
    dispatch({ type: "SET", key, value })
    persist({ [key]: value } as Partial<Settings>)
  }, [persist])

  const debounceTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  // Values waiting on a debounce timer — the local reducer already shows them,
  // so they must reach storage even if the component unmounts mid-debounce.
  const pendingWritesRef = useRef<Map<string, unknown>>(new Map())

  const debouncedUpdate = useCallback((key: string, value: unknown) => {
    if (debounceTimersRef.current[key]) clearTimeout(debounceTimersRef.current[key])
    pendingWritesRef.current.set(key, value)
    debounceTimersRef.current[key] = setTimeout(() => {
      pendingWritesRef.current.delete(key)
      persist({ [key]: value } as Partial<Settings>)
    }, 500)
  }, [persist])

  // Flush pending debounced writes on unmount (persist is safe post-unmount:
  // sync localStorage write + QueryClient that outlives the component)
  useEffect(() => () => {
    for (const t of Object.values(debounceTimersRef.current)) clearTimeout(t)
    if (pendingWritesRef.current.size > 0) {
      const patch: Partial<Settings> = {}
      for (const [k, v] of pendingWritesRef.current) {
        ;(patch as Record<string, unknown>)[k] = v
      }
      persist(patch)
    }
  }, [persist])

  const durationDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingDurationPatchRef = useRef<Partial<Settings> | null>(null)

  /**
   * Apply duration-setting edits as one group: dispatch locally right away,
   * mirror into the query cache so the timer display follows instantly, and
   * persist as a single patch after a short debounce. Grouping matters because
   * a preset click touches four keys at once.
   */
  const setDurationValues = useCallback((patch: Partial<Settings>) => {
    for (const [k, v] of Object.entries(patch)) {
      dispatch({ type: "SET", key: k as keyof Settings, value: v as Settings[keyof Settings] })
    }
    qc.setQueryData<Settings>(qk.settings, prev => (prev ? { ...prev, ...patch } : prev))
    pendingDurationPatchRef.current = { ...(pendingDurationPatchRef.current ?? {}), ...patch }
    if (durationDebounceRef.current) clearTimeout(durationDebounceRef.current)
    durationDebounceRef.current = setTimeout(() => {
      // Persist the accumulated group, not just the latest call's patch —
      // two sliders moved inside the window must both reach storage.
      const accumulated = pendingDurationPatchRef.current
      pendingDurationPatchRef.current = null
      if (accumulated) persist(accumulated)
    }, 500)
  }, [persist, qc])

  // Flush the pending duration group on unmount — same rationale as above
  useEffect(() => () => {
    if (durationDebounceRef.current) clearTimeout(durationDebounceRef.current)
    if (pendingDurationPatchRef.current) persist(pendingDurationPatchRef.current)
  }, [persist])

  // Keeps one file and returns the settings that show it.
  const storeBackgroundFile = useCallback(async (file: File): Promise<Partial<Settings>> => {
    if (!UPLOAD_TYPES.test(file.type)) throw new Error("Only images, MP4 and WebM videos work here")
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error(`File too large (max ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB)`)
    }
    try {
      return { backgroundId: await addUpload(file) }
    } catch {
      // IndexedDB unavailable or full — fall back to a localStorage data URL,
      // bounded by its much smaller quota.
      if (file.size > LEGACY_UPLOAD_BYTES) {
        throw new Error("Couldn't store the file — browser storage is full or unavailable")
      }
      return { backgroundId: "custom", customBackgroundUrl: await readAsDataUrl(file) }
    }
  }, [])

  const uploadFiles = useCallback(async (files: File[]) => {
    setIsUploading(true)
    let patch: Partial<Settings> | null = null
    // One at a time: each file can be 100 MB.
    for (const file of files) {
      try {
        patch = await storeBackgroundFile(file)
      } catch (e) {
        toast.error(file.name, { description: e instanceof Error ? e.message : "Upload failed" })
      }
    }
    setIsUploading(false)
    if (!patch) return
    // Show the newest file — unless shuffling, where it simply joins the draw.
    const joinsShuffle = state.backgroundId === SHUFFLE_ID && patch.backgroundId !== "custom"
    if (!joinsShuffle && !persist(patch)) return
    toast.success(files.length > 1 ? "Backgrounds uploaded" : "Background uploaded")
  }, [persist, state.backgroundId, storeBackgroundFile])

  const removeUpload = useCallback(async (ref: string) => {
    try {
      await deleteUpload(ref)
    } catch {
      toast.error("Couldn't remove the file")
      return
    }
    if (state.backgroundId === ref) set("backgroundId", DEFAULT_SETTINGS.backgroundId)
  }, [set, state.backgroundId])

  const durationSliders = useMemo(() => [
    // Up to 2 hours: covers classic 25, 50/10 and 90-minute deep-work
    // blocks with room to spare, while keeping the slider fine enough to hit
    // the common values. (The schema still accepts up to 180, so a longer
    // stored value stays valid.)
    { label: "Work", value: state.workDuration, key: "workDuration", min: 5, max: 120, step: 5 },
    { label: "Short Break", value: state.shortBreakDuration, key: "shortBreakDuration", min: 1, max: 15, step: 1 },
    { label: "Long Break", value: state.longBreakDuration, key: "longBreakDuration", min: 5, max: 30, step: 5 },
    { label: "Sessions before long break", value: state.sessionsBeforeLongBreak, key: "sessionsBeforeLongBreak", min: 2, max: 8, step: 1 },
  ] as const, [state.workDuration, state.shortBreakDuration, state.longBreakDuration, state.sessionsBeforeLongBreak])

  // Slider changes dispatch locally and persist through the group debounce —
  // self-contained so consumers can't forget the persist half.

  const saveCustomBackground = useCallback(() => {
    const url = customUrlInput.trim()
    if (!url) {
      toast.error("Please enter a URL")
      return
    }
    if (!isValidHttpUrl(url)) {
      toast.error("That doesn't look like a valid link", {
        description: "Paste a direct image/video URL starting with https://",
      })
      return
    }
    if (isUnsupportedShareUrl(url)) {
      toast.error("Tenor page links can't be used directly", {
        description: "Copy the GIF's direct media link (media.tenor.com/…) and paste that instead.",
      })
      return
    }
    if (!persist({ backgroundId: "custom", customBackgroundUrl: url })) return
    dispatch({ type: "SET", key: "customBackgroundUrl", value: url })
    toast.success("Background updated")
  }, [customUrlInput, persist])

  const saveCustomMascotUrl = useCallback(() => {
    const url = customMascotUrlInput.trim()
    if (!url) {
      toast.error("Please enter a URL")
      return
    }
    if (!isValidHttpUrl(url)) {
      toast.error("That doesn't look like a valid link", {
        description: "Paste a direct image or GIF URL starting with https://",
      })
      return
    }
    if (isUnsupportedShareUrl(url)) {
      toast.error("Tenor page links can't be used directly", {
        description: "Copy the GIF's direct media link (media.tenor.com/…) and paste that instead.",
      })
      return
    }
    if (!persist({ mascot: "custom", customMascotUrl: url })) return
    dispatch({ type: "SET", key: "customMascotUrl", value: url })
    dispatch({ type: "SET", key: "mascot", value: "custom" as MascotType })
    toast.success("Companion updated")
  }, [customMascotUrlInput, persist])

  const setNotificationsEnabled = useCallback((v: boolean) => {
    if (v && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "denied") {
        toast.error("Notifications blocked", { description: "Enable them in your browser's site settings (click the lock icon in the address bar)." })
        return
      }
      if (Notification.permission === "default") {
        Notification.requestPermission().then(result => {
          if (result === "granted") {
            set("notificationsEnabled", true)
          } else {
            // "denied" or the prompt being dismissed ("default") — either way
            // the setting must not read as enabled when nothing can fire.
            toast.error("Notifications not enabled", { description: "Permission was dismissed. Allow notifications in your browser's site settings to get session reminders." })
          }
        })
        return
      }
    }
    set("notificationsEnabled", v)
  }, [set])

  const namedSetters = useMemo(() => ({
    setAlarmSound: (v: AlarmType) => set("alarmSound", v),
    setBackgroundId: (v: string) => set("backgroundId", v),
    setShuffleSource: (v: ShuffleSource) => set("shuffleSource", v),
    setAutoStartTimer: (v: boolean) => set("autoStartTimer", v),
    setNotifyWorkComplete: (v: boolean) => set("notifyWorkComplete", v),
    setNotifyBreakComplete: (v: boolean) => set("notifyBreakComplete", v),
    setNotifyIdleReminder: (v: boolean) => set("notifyIdleReminder", v),
    setMascot: (v: MascotType) => set("mascot", v),
    setAutoBreathingAfterBreak: (v: boolean) => set("autoBreathingAfterBreak", v),
    setTimerTheme: (v: TimerThemeType) => set("timerTheme", v),
    setPlayerSkin: (v: PlayerSkin) => set("playerSkin", v),
    setPlayerLyrics: (v: boolean) => set("playerLyrics", v),
    setPlayerLyricsOnly: (v: boolean) => set("playerLyricsOnly", v),
    setPlayerWidth: (v: number) => set("playerWidth", v),
    setPlayerCollapsed: (v: boolean) => set("playerCollapsed", v),
    setTimerOpacity: (v: number) => set("timerOpacity", v),
    setTimerScale: (v: number) => set("timerScale", v),
    setMasterVolume: (v: number) => set("masterVolume", v),
    setAlarmVolume: (v: number) => set("alarmVolume", v),
    setYouTubeUrl: (v: string) => set("youtubeUrl", v),
    // One drag = one save; both halves go out as a single patch.
    setTimerPos: (x: number, y: number) => {
      dispatch({ type: "SET", key: "timerX", value: x })
      dispatch({ type: "SET", key: "timerY", value: y })
      persist({ timerX: x, timerY: y })
    },
    setNowPlayingPos: (x: number, y: number) => {
      dispatch({ type: "SET", key: "nowPlayingX", value: x })
      dispatch({ type: "SET", key: "nowPlayingY", value: y })
      persist({ nowPlayingX: x, nowPlayingY: y })
    },
  }), [set, persist])

  const toggleSound = useCallback((key: SoundKey) => {
    const ek = `${key}Enabled` as keyof Settings
    set(ek, !state[ek] as never)
  }, [state, set])

  const setSoundVolume = useCallback((key: SoundKey, vol: number) => {
    const vk = `${key}Volume` as keyof Settings
    dispatch({ type: "SET", key: vk, value: vol })
    debouncedUpdate(vk as string, vol)
  }, [debouncedUpdate])

  return {
    ...state,
    ...namedSetters,
    durationSliders,
    setDurationValues,
    toggleSound,
    setSoundVolume,
    customUrlInput,
    setCustomUrlInput,
    saveCustomBackground,
    customMascotUrlInput,
    setCustomMascotUrlInput,
    saveCustomMascotUrl,
    setNotificationsEnabled,
    uploadFiles,
    removeUpload,
    isUploading,
  }
}
