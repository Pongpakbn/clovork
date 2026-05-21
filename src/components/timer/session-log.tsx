"use client"

import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { format } from "date-fns"
import { Coffee, Brain, Clock } from "lucide-react"
import { useMemo } from "react"

export function SessionLog() {
  const { data: sessions = [] } = trpc.sessions.listToday.useQuery()
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit: 200 },
    { getNextPageParam: (p) => p.nextCursor }
  )
  const tasks = useMemo(() => tasksData?.pages.flatMap(p => p.items) ?? [], [tasksData])

  const getTaskTitle = (taskId: string | null) => {
    if (!taskId) return null
    return tasks.find(t => t.id === taskId)?.title
  }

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

  const completedSessions = sessions.filter(s => s.completed)

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-medium">
          Today&apos;s Sessions ({completedSessions.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        {completedSessions.length === 0 ? (
          <EmptyState
            icon={<Brain className="h-6 w-6 text-muted-foreground" />}
            title="No sessions yet"
            description="Start a focus session to see it logged here."
          />
        ) : (
          <div className="flex flex-col gap-2 max-h-64 overflow-y-auto">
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
      </CardContent>
    </Card>
  )
}
