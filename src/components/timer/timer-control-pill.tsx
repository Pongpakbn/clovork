"use client"

import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { TaskPanel } from "@/components/layout/task-panel"
import { TimerTools } from "@/components/timer/timer-tools"
import { SessionBadge } from "@/components/timer/session-badge"
import {
  Maximize2,
  PictureInPicture2,
  CalendarDays,
  BarChart3,
  Cog,
  BellOff,
  UserPlus,
  Download,
} from "lucide-react"

interface TimerControlPillProps {
  isGuest: boolean
  linkedTaskId: string | null
  onSelectTask: (id: string | null) => void
  muted: boolean
  onToggleMute: () => void
  displayStyle: "circle" | "flip"
  onToggleDisplayStyle: () => void
  onOpenBreathing: () => void
  isFullscreen: boolean
  fullscreenSupported: boolean
  toggleFullscreen: () => void
  isPipOpen: boolean
  pipSupported: boolean
  togglePip: () => void
  isInstallable: boolean
  promptInstall: () => void
  notificationsBlocked: boolean
}

export function TimerControlPill({
  isGuest,
  linkedTaskId,
  onSelectTask,
  muted,
  onToggleMute,
  displayStyle,
  onToggleDisplayStyle,
  onOpenBreathing,
  isFullscreen,
  fullscreenSupported,
  toggleFullscreen,
  isPipOpen,
  pipSupported,
  togglePip,
  isInstallable,
  promptInstall,
  notificationsBlocked,
}: TimerControlPillProps) {
  const router = useRouter()

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-8 sm:bottom-8 sm:w-auto z-40 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
      {/* Navigation Pill */}
      <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-background/60 backdrop-blur-2xl border border-border shadow-2xl">
        {!isGuest && (
          <TaskPanel
            linkedTaskId={linkedTaskId}
            onSelectTask={onSelectTask}
          />
        )}
        {!isGuest && <div className="w-px h-6 bg-border mx-1" />}
        {!isGuest && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
              onClick={() => router.push("/calendar")}
              aria-label="Calendar"
            >
              <CalendarDays className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
              onClick={() => router.push("/stats")}
              aria-label="Statistics"
            >
              <BarChart3 className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 sm:h-11 sm:w-11 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-all"
              onClick={() => router.push("/settings")}
              aria-label="Settings"
            >
              <Cog className="h-4 w-4 sm:h-5 sm:w-5" />
            </Button>
          </>
        )}
        {isGuest && (
          <Button
            variant="ghost"
            size="sm"
            className="h-11 rounded-xl text-xs font-medium text-primary hover:text-primary hover:bg-primary/10 transition-all"
            onClick={() => router.push("/register")}
          >
            <UserPlus className="h-4 w-4 mr-1.5" />
            Sign Up
          </Button>
        )}
      </div>

      {/* Actions Pill */}
      <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-background/60 backdrop-blur-2xl border border-border shadow-2xl">
        {!isGuest && <SessionBadge />}
        <div className="w-px h-6 bg-border mx-1" />
        <TimerTools
          muted={muted}
          onToggleMute={onToggleMute}
          displayStyle={displayStyle}
          onToggleDisplayStyle={onToggleDisplayStyle}
          onOpenBreathing={onOpenBreathing}
          isGuest={isGuest}
        />
        {notificationsBlocked && (
          <div title="Notifications are blocked. Enable them in your browser settings.">
            <BellOff className="h-4 w-4 text-orange-500" />
          </div>
        )}
        <div className="w-px h-6 bg-border mx-1" />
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
        {pipSupported && (
          <Button
            variant="ghost"
            size="icon"
            className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl transition-all ${isPipOpen ? "text-foreground bg-accent" : "text-muted-foreground hover:text-foreground hover:bg-accent"}`}
            onClick={togglePip}
            aria-label={isPipOpen ? "Close Picture in Picture" : "Picture in Picture"}
          >
            <PictureInPicture2 className="h-4 w-4 sm:h-5 sm:w-5" />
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
}
