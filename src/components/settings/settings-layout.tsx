"use client"

import { useState } from "react"
import { cn } from "@/lib/utils"
import {
  Sun,
  Timer,
  FlipHorizontal,
  Volume2,
  Wind,
  Palette,
  Database,
} from "lucide-react"
import { SessionSection } from "./sections/session-section"
import { TimerSection } from "./sections/timer-section"
import { DisplaySection } from "./sections/display-section"
import { SoundSection } from "./sections/sound-section"
import { FocusSection } from "./sections/focus-section"
import { AppearanceSection } from "./sections/appearance-section"
import { DataSection } from "./sections/data-section"

const SECTIONS = [
  { id: "session", icon: Sun, label: "Session" },
  { id: "timer", icon: Timer, label: "Timer" },
  { id: "display", icon: FlipHorizontal, label: "Display" },
  { id: "sound", icon: Volume2, label: "Sound" },
  { id: "focus", icon: Wind, label: "Focus" },
  { id: "appearance", icon: Palette, label: "Appearance" },
  { id: "data", icon: Database, label: "Data" },
] as const

type SectionId = typeof SECTIONS[number]["id"]

const SECTION_COMPONENTS: Record<SectionId, React.ComponentType> = {
  session: SessionSection,
  timer: TimerSection,
  display: DisplaySection,
  sound: SoundSection,
  focus: FocusSection,
  appearance: AppearanceSection,
  data: DataSection,
}

export function SettingsLayout() {
  const [active, setActive] = useState<SectionId>("session")
  const Content = SECTION_COMPONENTS[active]

  return (
    <div className="flex flex-col sm:flex-row flex-1 min-h-0 overflow-hidden">
      {/* Left nav */}
      <nav className="flex sm:flex-col gap-0.5 sm:gap-0.5 overflow-x-auto sm:overflow-visible sm:w-48 sm:shrink-0 sm:pr-4 scrollbar-hide -mx-1 px-1 sm:mx-0 sm:px-0 pb-2 sm:pb-0 shrink-0">
        {SECTIONS.map(s => {
          const Icon = s.icon
          return (
            <button
              key={s.id}
              onClick={() => setActive(s.id)}
              className={cn(
                "flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all whitespace-nowrap",
                active === s.id
                  ? "bg-foreground/6 text-foreground"
                  : "text-muted-foreground/70 hover:text-foreground hover:bg-foreground/3"
              )}
            >
              <Icon className={cn("h-4.5 w-4.5 transition-colors", active === s.id ? "text-foreground" : "text-muted-foreground/50")} />
              <span>{s.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Divider */}
      <div className="hidden sm:block w-px bg-border/60 shrink-0" />

      {/* Right content — only this scrolls */}
      <div className="flex-1 min-w-0 overflow-y-auto scrollbar-hide sm:pl-6">
        <Content />
      </div>
    </div>
  )
}
