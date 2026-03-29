"use client"

import { useState, useEffect, useRef } from "react"
import { trpc } from "@/lib/trpc"
import { playSound, stopSound, setVolume as setWebVolume, stopAll } from "@/lib/audio"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"

interface SoundMixerProps {
  muted: boolean
}

const WEB_SOUNDS = ["rain", "cafe", "fire"] as const
type WebSoundKey = typeof WEB_SOUNDS[number]

// Lofi uses HTML Audio stream
const LOFI_URL = "https://streams.ilovemusic.de/iloveradio17.mp3"

export function SoundMixer({ muted }: SoundMixerProps) {
  const utils = trpc.useUtils()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })
  const updateSettings = trpc.settings.update.useMutation({
    onSuccess: () => utils.settings.get.invalidate(),
  })

  const lofiRef = useRef<HTMLAudioElement | null>(null)
  const [lofiEnabled, setLofiEnabled] = useState(false)
  const [lofiVolume, setLofiVolume] = useState(50)
  const [webEnabled, setWebEnabled] = useState<Record<WebSoundKey, boolean>>({
    rain: false,
    cafe: false,
    fire: false,
  })
  const [webVolumes, setWebVolumes] = useState<Record<WebSoundKey, number>>({
    rain: 50,
    cafe: 50,
    fire: 50,
  })

  // Sync with settings
  useEffect(() => {
    if (!settings) return
    setLofiEnabled(settings.lofiEnabled ?? false)
    setLofiVolume(settings.lofiVolume ?? 50)
    setWebEnabled({
      rain: settings.rainEnabled ?? false,
      cafe: settings.cafeEnabled ?? false,
      fire: settings.fireEnabled ?? false,
    })
    setWebVolumes({
      rain: settings.rainVolume ?? 50,
      cafe: settings.cafeVolume ?? 50,
      fire: settings.fireVolume ?? 50,
    })
  }, [settings])

  // Setup Lofi audio
  useEffect(() => {
    if (!lofiRef.current) {
      lofiRef.current = new Audio(LOFI_URL)
      lofiRef.current.loop = true
      lofiRef.current.volume = 0
    }
  }, [])

  // Handle lofi play/stop
  useEffect(() => {
    const audio = lofiRef.current
    if (!audio) return
    if (muted || !lofiEnabled) {
      audio.pause()
    } else {
      audio.volume = lofiVolume / 100
      audio.play().catch(() => {})
    }
  }, [lofiEnabled, muted, lofiVolume])

  // Handle web sounds
  useEffect(() => {
    WEB_SOUNDS.forEach(key => {
      if (muted || !webEnabled[key]) {
        stopSound(key)
      } else {
        playSound(key, webVolumes[key] / 100)
      }
    })
  }, [webEnabled, muted])

  // Handle web volume
  useEffect(() => {
    WEB_SOUNDS.forEach(key => {
      if (webEnabled[key] && !muted) {
        setWebVolume(key, webVolumes[key] / 100)
      }
    })
  }, [webVolumes, webEnabled, muted])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAll()
      lofiRef.current?.pause()
    }
  }, [])

  const toggleLofi = () => {
    const next = !lofiEnabled
    setLofiEnabled(next)
    updateSettings.mutate({ lofiEnabled: next, lofiVolume })
  }

  const toggleWeb = (key: WebSoundKey) => {
    const next = { ...webEnabled, [key]: !webEnabled[key] }
    setWebEnabled(next)
    updateSettings.mutate({ [`${key}Enabled`]: next[key], [`${key}Volume`]: webVolumes[key] } as Parameters<typeof updateSettings.mutate>[0])
  }

  const handleLofiVolume = (v: number[]) => {
    setLofiVolume(v[0])
    if (lofiRef.current) lofiRef.current.volume = v[0] / 100
    updateSettings.mutate({ lofiVolume: v[0] })
  }

  const handleWebVolume = (key: WebSoundKey, v: number[]) => {
    setWebVolumes(prev => ({ ...prev, [key]: v[0] }))
    if (webEnabled[key] && !muted) setWebVolume(key, v[0] / 100)
    updateSettings.mutate({ [`${key}Volume`]: v[0] } as Parameters<typeof updateSettings.mutate>[0])
  }

  const allEnabled = lofiEnabled || Object.values(webEnabled).some(Boolean)

  return (
    <div className="bg-card border rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Ambient Sounds</h3>
        {muted && <Badge variant="secondary">Muted</Badge>}
        {!muted && allEnabled && <Badge>Playing</Badge>}
      </div>

      {/* Lofi */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <button
            onClick={toggleLofi}
            className={`flex items-center gap-2 text-sm transition-opacity ${
              lofiEnabled && !muted ? "opacity-100" : "opacity-50"
            }`}
          >
            <span>🎵</span>
            <span className="font-medium">Lofi Music</span>
          </button>
          <span className="text-xs text-muted-foreground font-mono">{lofiVolume}%</span>
        </div>
        <Slider
          value={[lofiVolume]}
          onValueChange={handleLofiVolume}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      {/* Rain */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => toggleWeb("rain")}
            className={`flex items-center gap-2 text-sm transition-opacity ${
              webEnabled.rain && !muted ? "opacity-100" : "opacity-50"
            }`}
          >
            <span>🌧️</span>
            <span className="font-medium">Rain</span>
          </button>
          <span className="text-xs text-muted-foreground font-mono">{webVolumes.rain}%</span>
        </div>
        <Slider
          value={[webVolumes.rain]}
          onValueChange={v => handleWebVolume("rain", v)}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      {/* Cafe */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => toggleWeb("cafe")}
            className={`flex items-center gap-2 text-sm transition-opacity ${
              webEnabled.cafe && !muted ? "opacity-100" : "opacity-50"
            }`}
          >
            <span>☕</span>
            <span className="font-medium">Cafe</span>
          </button>
          <span className="text-xs text-muted-foreground font-mono">{webVolumes.cafe}%</span>
        </div>
        <Slider
          value={[webVolumes.cafe]}
          onValueChange={v => handleWebVolume("cafe", v)}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      {/* Fire */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <button
            onClick={() => toggleWeb("fire")}
            className={`flex items-center gap-2 text-sm transition-opacity ${
              webEnabled.fire && !muted ? "opacity-100" : "opacity-50"
            }`}
          >
            <span>🔥</span>
            <span className="font-medium">Fireplace</span>
          </button>
          <span className="text-xs text-muted-foreground font-mono">{webVolumes.fire}%</span>
        </div>
        <Slider
          value={[webVolumes.fire]}
          onValueChange={v => handleWebVolume("fire", v)}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>
    </div>
  )
}
