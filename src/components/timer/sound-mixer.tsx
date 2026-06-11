"use client"

import { useRef, useState, useEffect } from "react"
import { useSoundSettings, type SoundKey } from "@/hooks/use-sound-settings"
import { playSound, stopSound, setVolume as setWebVolume } from "@/lib/audio"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"

const SOUNDS: SoundKey[] = ["rain", "cafe", "fire", "lofi"]

const SOUND_META: Record<SoundKey, { icon: string; label: string }> = {
  rain:  { icon: "🌧️", label: "Rain" },
  cafe:  { icon: "☕", label: "Cafe" },
  fire:  { icon: "🔥", label: "Fireplace" },
  lofi:  { icon: "🎵", label: "Lofi Music" },
}

const MASTER_VOLUME_KEY = "clovork-master-volume"

function getStoredMasterVolume(): number {
  try {
    const v = localStorage.getItem(MASTER_VOLUME_KEY)
    return v ? parseInt(v, 10) : 100
  } catch {
    return 100
  }
}

interface SoundMixerProps {
  muted: boolean
  onMasterVolumeChange?: (volume: number) => void
}

export function SoundMixer({ muted, onMasterVolumeChange }: SoundMixerProps) {
  const s = useSoundSettings()
  const [masterVolume, setMasterVolume] = useState(getStoredMasterVolume)

  const volumeTimerRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  useEffect(() => {
    onMasterVolumeChange?.(masterVolume)
  }, [masterVolume, onMasterVolumeChange])

  const isEnabled = (key: SoundKey) => {
    const map: Record<SoundKey, boolean> = { rain: s.rainEnabled, cafe: s.cafeEnabled, fire: s.fireEnabled, lofi: s.lofiEnabled }
    return map[key]
  }

  const getVolume = (key: SoundKey) => {
    const map: Record<SoundKey, number> = { rain: s.rainVolume, cafe: s.cafeVolume, fire: s.fireVolume, lofi: s.lofiVolume }
    return map[key]
  }

  const handleMasterVolume = (v: number[]) => {
    const vol = v[0]
    setMasterVolume(vol)
    try { localStorage.setItem(MASTER_VOLUME_KEY, String(vol)) } catch {}
    if (!muted) {
      SOUNDS.forEach(key => {
        if (isEnabled(key)) {
          setWebVolume(key, (getVolume(key) / 100) * (vol / 100))
        }
      })
    }
  }

  const handleVolume = (key: SoundKey, v: number[]) => {
    if (isEnabled(key) && !muted) {
      setWebVolume(key, (v[0] / 100) * (masterVolume / 100))
    }
    if (volumeTimerRef.current[key]) clearTimeout(volumeTimerRef.current[key])
    volumeTimerRef.current[key] = setTimeout(() => {
      s.setSoundVolume(key, v[0])
    }, 500)
  }

  const allEnabled = SOUNDS.some(key => isEnabled(key))

  return (
    <div className="bg-card border rounded-xl p-4 shadow-sm space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Ambient Sounds</h3>
        {muted && <Badge variant="secondary">Muted</Badge>}
        {!muted && allEnabled && <Badge>Playing</Badge>}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">Master Volume</span>
          <span className="text-xs text-muted-foreground font-mono">{masterVolume}%</span>
        </div>
        <Slider
          value={[masterVolume]}
          onValueChange={handleMasterVolume}
          max={100}
          step={5}
          disabled={muted}
        />
      </div>

      {SOUNDS.map(key => (
        <div key={key} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                const willEnable = !isEnabled(key)
                s.toggleSound(key)
                if (muted) return
                if (willEnable) {
                  playSound(key, (getVolume(key) / 100) * (masterVolume / 100))
                } else {
                  stopSound(key)
                }
              }}
              className={`flex items-center gap-2 text-sm transition-opacity ${
                isEnabled(key) && !muted ? "opacity-100" : "opacity-50"
              }`}
              aria-label={`Toggle ${SOUND_META[key].label}`}
              aria-pressed={isEnabled(key)}
            >
              <span>{SOUND_META[key].icon}</span>
              <span className="font-medium">{SOUND_META[key].label}</span>
            </button>
            <span className="text-xs text-muted-foreground font-mono">{getVolume(key)}%</span>
          </div>
          <Slider
            value={[getVolume(key)]}
            onValueChange={v => handleVolume(key, v)}
            max={100}
            step={5}
            disabled={muted}
          />
        </div>
      ))}
    </div>
  )
}
