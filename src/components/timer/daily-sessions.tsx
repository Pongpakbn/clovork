import { CircleCheck } from "lucide-react"

export function DailySessions({ completedSessions }: { completedSessions: number }) {
  return (
    <p role="status" aria-atomic="true" className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 px-4 py-2 text-xs text-muted-foreground backdrop-blur-xl">
      <CircleCheck className="h-4 w-4" aria-hidden="true" />
      <span>
        Today: <span className="font-semibold tabular-nums text-foreground">{completedSessions}</span> focus {completedSessions === 1 ? "session" : "sessions"} completed
      </span>
    </p>
  )
}
