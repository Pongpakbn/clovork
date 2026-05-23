import { cn } from "@/lib/utils"

interface PomodoroDotsProps {
  completed: number | null | undefined
  estimate: number | null | undefined
  size?: "sm" | "lg"
}

export function PomodoroDots({ completed = 0, estimate = 0, size = "sm" }: PomodoroDotsProps) {
  if (!estimate || estimate <= 0) return null

  const done = completed ?? 0
  const isComplete = done >= estimate
  const dotSize = size === "lg" ? "h-2.5 w-2.5" : "h-2 w-2"

  if (estimate > 8) {
    const pct = Math.min((done / estimate) * 100, 100)
    return (
      <div className="flex items-center gap-1.5">
        <div className="h-1.5 w-16 bg-muted rounded-full overflow-hidden">
          <div
            className={cn("h-full rounded-full transition-all", isComplete ? "bg-green-500" : "bg-primary")}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-xs text-muted-foreground tabular-nums">{done}/{estimate}</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1">
      {Array.from({ length: estimate }).map((_, i) => (
        <div
          key={i}
          className={cn(
            `${dotSize} rounded-full transition-colors`,
            i < done
              ? isComplete ? "bg-green-500" : "bg-primary"
              : "bg-muted-foreground/20"
          )}
        />
      ))}
    </div>
  )
}
