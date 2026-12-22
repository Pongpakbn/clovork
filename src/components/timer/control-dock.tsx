"use client"

import { memo } from "react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { BellOff, Download, Focus as FocusIcon, Maximize2, Minimize2, Music, Palette, Settings, Timer, Wind } from "lucide-react"
import { SectionDrawer } from "@/components/timer/section-drawer"
import { SectionTrigger } from "@/components/timer/section-trigger"
import { Dialog, DialogTrigger } from "@/components/ui/dialog"
import { BreathingDialogContent } from "@/components/timer/breathing-dialog-content"
import { SoundDock } from "@/components/timer/sound-dock"
import { SHORTCUTS } from "@/components/timer/shortcuts-popover"
import { DOCK_CIRCLE, DOCK_ICON, DOCK_PILL } from "@/components/timer/dock-styles"
import { TimerSection } from "@/components/settings/sections/timer-section"
import { AppearanceSection } from "@/components/settings/sections/appearance-section"
import { setYouTubeSearchOpen } from "@/lib/search-dialog-store"
import { setDockSlot } from "@/lib/dock-slot-store"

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
 * The page chrome around the timer, laid out like a game HUD. Top right: Focus mode and a gear menu
 * (fullscreen, install, keyboard shortcuts). Bottom bar, left to right: the Music button (opens the
 * YouTube search), the now-playing player (when the "Bottom bar" skin is chosen), the sounds that
 * are on, and the round Timer / Breathing / Appearance buttons. Not to be confused with
 * TimerControls — the Start/Pause/Reset/Skip set inside the timer itself.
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
    <>
      {/* Top right */}
      <div className="fixed right-4 top-4 z-40 flex items-center gap-2 sm:right-8 sm:top-8">
        {notificationsBlocked && (
          <div
            role="status"
            aria-label="Notifications are blocked. Enable them in your browser's site settings."
            title="Notifications are blocked. Enable them in your browser settings."
            className="grid h-11 w-11 place-items-center sm:h-12 sm:w-12"
          >
            <BellOff className="h-5 w-5 text-orange-500" aria-hidden="true" />
          </div>
        )}
        <Button variant="ghost" size="icon" className={DOCK_CIRCLE} onClick={onOpenFocusMode} aria-label="Focus Mode" title="Focus Mode">
          <FocusIcon className="h-5 w-5" />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className={DOCK_CIRCLE} aria-label="Settings menu" title="More">
              <Settings className="h-5 w-5" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-64 p-3" align="end" side="bottom" sideOffset={10}>
            <div className="mb-3 space-y-1">
              {fullscreenSupported && (
                <Button variant="ghost" className="w-full justify-start gap-2" onClick={toggleFullscreen}>
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                  {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                </Button>
              )}
              {isInstallable && (
                <Button variant="ghost" className="w-full justify-start gap-2" onClick={promptInstall}>
                  <Download className="h-4 w-4" />
                  Install app
                </Button>
              )}
            </div>
            <p className="mb-2 text-[13px] font-medium">Keyboard shortcuts</p>
            <div className="space-y-1.5">
              {SHORTCUTS.map(sc => (
                <div key={sc.label} className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{sc.label}</span>
                  <span className="flex gap-1">
                    {sc.keys.map(k => (
                      <kbd key={k} className="rounded-md border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-[11px]">
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Bottom bar: Music, the player, the sounds and the Timer / Breathing / Appearance buttons — Music, the player and the
          sounds are cards in the same glass style, the three buttons stay separate round buttons. From 1024px up it is a 3-column grid with equal side columns, so the player
          is always exactly in the middle of the screen (under the timer): Music hugs its left edge, the
          sounds and the round buttons fill the right column (stacking if it is too narrow). Below that the
          cards simply flow, with the player on its own full-width row. */}
      <div className="fixed inset-x-3 bottom-3 z-40 flex flex-wrap items-end justify-center gap-2 sm:inset-x-6 sm:bottom-6 sm:gap-3 lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className={`${DOCK_PILL} order-2 flex flex-col items-center gap-0.5 px-3 py-2 lg:order-none lg:col-start-1 lg:row-start-1 lg:justify-self-end`}>
          <Button
            variant="ghost"
            size="icon"
            className={DOCK_ICON}
            onClick={() => setYouTubeSearchOpen(true)}
            aria-label="Search YouTube"
            title="Music — search YouTube"
          >
            <Music className="h-5 w-5" />
          </Button>
          <span aria-hidden className="text-[11px] font-medium text-muted-foreground">Music</span>
        </div>
        {/* The now-playing player lands here when the "Bottom bar" skin is on; hidden while empty. */}
        <div ref={setDockSlot} className="order-1 w-full min-w-0 empty:hidden lg:order-none lg:col-start-2 lg:row-start-1 lg:w-[clamp(24rem,34vw,32rem)]" />
        <div className="contents lg:col-start-3 lg:row-start-1 lg:flex lg:min-w-0 lg:flex-wrap lg:items-end lg:justify-between lg:gap-2">
          <div className="order-3 min-w-0 lg:order-none">
            <SoundDock />
          </div>
          <div className="order-first ml-auto flex items-start gap-2 lg:order-none">
            <SectionDrawer icon={Timer} label="Timer">
              <TimerSection />
            </SectionDrawer>
            <Dialog>
              <DialogTrigger asChild>
                <SectionTrigger icon={Wind} label="Breathing" />
              </DialogTrigger>
              <BreathingDialogContent />
            </Dialog>
            <SectionDrawer icon={Palette} label="Appearance">
              <AppearanceSection />
            </SectionDrawer>
          </div>
        </div>
      </div>
    </>
  )
})
