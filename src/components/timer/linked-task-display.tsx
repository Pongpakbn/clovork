import { PomodoroDots } from "@/components/timer/pomodoro-dots"

interface LinkedTaskDisplayProps {
  title: string
  pomodorosCompleted: number | null | undefined
  pomodorosEstimate: number | null | undefined
}

export function LinkedTaskDisplay({ title, pomodorosCompleted, pomodorosEstimate }: LinkedTaskDisplayProps) {
  return (
    <div className="flex items-center gap-3 -mb-10">
      <div className="flex items-center gap-2 min-w-0">
        <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse shrink-0" />
        <span className="text-sm font-medium text-foreground truncate max-w-60">{title}</span>
      </div>
      <PomodoroDots completed={pomodorosCompleted} estimate={pomodorosEstimate} size="sm" />
    </div>
  )
}
