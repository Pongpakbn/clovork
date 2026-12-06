"use client"

import { memo } from "react"
import { Button } from "@/components/ui/button"
import {
  Maximize2,
  BellOff,
  Download,
  Timer,
  Wind,
  Palette,
  Focus as FocusIcon,
} from "lucide-react"
import { SoundPopover } from "@/components/timer/sound-popover"
import { ShortcutsPopover } from "@/components/timer/shortcuts-popover"
import { SectionDrawer } from "@/components/timer/section-drawer"
import { SectionDialog } from "@/components/timer/section-dialog"
import { TimerSection } from "@/components/settings/sections/timer-section"
import { FocusSection } from "@/components/settings/sections/focus-section"
import { AppearanceSection } from "@/components/settings/sections/appearance-section"

interface ControlDockProps {
  isFullscreen: boolean
  fullscreenSupported: boolean
  toggleFullscreen: () => void
  isInstallable: boolean
  promptInstall: () => void
  notificationsBlocked: boolean
  onOpenFocusMode: () => void
}

/**
 * The fixed bottom dock: settings sections on the left, quick actions
 * (focus mode, sound, shortcuts, fullscreen, install) on the right. Not to be
 * confused with TimerControls — the Start/Pause/Reset/Skip set inside the
 * timer itself.
 */
// Memoized: a heavy subtree (settings sections, popovers) that never depends
// on the per-second tick — all props are stable while the timer runs.
export const ControlDock = memo(function ControlDock({
  isFullscreen,
  fullscreenSupported,
  toggleFullscreen,
  isInstallable,
  promptInstall,
  notificationsBlocked,
  onOpenFocusMode,
}: ControlDockProps) {
  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-8 sm:bottom-8 sm:w-auto z-40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
      {/* Settings Pills */}
      <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-background/35 backdrop-blur-2xl border border-white/10 shadow-2xl">
        <SectionDrawer icon={Timer} label="Timer">
          <TimerSection />
        </SectionDrawer>
        <SectionDialog icon={Wind} label="Breathing" wide>
          <FocusSection />
        </SectionDialog>
        <SectionDrawer icon={Palette} label="Appearance">
          <AppearanceSection />
        </SectionDrawer>
      </div>

      {/* Actions Pill */}
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-background/35 backdrop-blur-2xl border border-white/10 shadow-2xl">
        {notificationsBlocked && (
          <div
            role="status"
            aria-label="Notifications are blocked. Enable them in your browser's site settings."
            title="Notifications are blocked. Enable them in your browser settings."
            className="grid place-items-center h-9 w-9 sm:h-11 sm:w-11"
          >
            <BellOff className="h-4 w-4 sm:h-5 sm:w-5 text-orange-500" aria-hidden="true" />
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenFocusMode}
          className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
          aria-label="Focus Mode"
          title="Focus Mode"
        >
          <FocusIcon className="h-4 w-4 sm:h-5 sm:w-5" />
        </Button>
        <SoundPopover />
        <ShortcutsPopover />
        {fullscreenSupported && (
          <Button
            variant="ghost"
            size="icon"
            className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl transition-all ${isFullscreen ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
          >
            <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        )}
        {isInstallable && (
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
            onClick={promptInstall}
            aria-label="Install App"
          >
            <Download className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        )}
      </div>
    </div>
  )
})
