"use client"

import { trpc } from "@/lib/trpc"
import { useMemo } from "react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Brain, Coffee, Clock, List } from "lucide-react"
import { useState } from "react"

const sessionIcons = {
  work: <Brain className="h-3 w-3" />,
  short_break: <Coffee className="h-3 w-3" />,
  long_break: <Clock className="h-3 w-3" />,
}

const sessionColors = {
  work: "bg-primary text-primary-foreground",
  short_break: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  long_break: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
}

export function SessionBadge() {
  const [open, setOpen] = useState(false)
  const { data: sessions = [] } = trpc.sessions.listToday.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (p) => p.nextCursor }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const completedSessions = sessions.filter(s => s.completed)
  const count = completedSessions.length

  const getTaskTitle = (taskId: string | null) => {
    if (!taskId) return null
    return tasks.find(t => t.id === taskId)?.title
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl h-10"
      >
        <List className="h-4 w-4" />
        {count} session{count !== 1 ? "s" : ""}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-center">
              Today&apos;s Sessions ({count})
            </DialogTitle>
            <DialogDescription className="sr-only">Sessions completed today</DialogDescription>
          </DialogHeader>
          {count === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              No sessions completed today yet.
            </p>
          ) : (
            <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
              {completedSessions.map(session => (
                <div
                  key={session.id}
                  className="flex items-center gap-3 text-sm p-2 rounded-lg bg-muted/50"
                >
                  <div className={cn("p-1.5 rounded", sessionColors[session.type])}>
                    {sessionIcons[session.type]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {session.type === "work" ? "Focus" :
                       session.type === "short_break" ? "Short Break" : "Long Break"}
                    </p>
                    {session.taskId && (
                      <p className="text-xs text-muted-foreground truncate">
                        {getTaskTitle(session.taskId)}
                      </p>
                    )}
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {format(session.startedAt, "HH:mm")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
