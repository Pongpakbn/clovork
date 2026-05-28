import { useMemo } from "react"
import { trpc } from "@/lib/trpc"

const DONE_NAMES = new Set(["done", "completed", "finished"])

export function isDoneColumn(title: string): boolean {
  return DONE_NAMES.has(title.toLowerCase())
}

export function getDoneColumnIds(columns: { id: string; title: string }[]): Set<string> {
  return new Set(columns.filter((c) => isDoneColumn(c.title)).map((c) => c.id))
}

export function getNextPosition(tasks: { position: number }[]): number {
  return tasks.length > 0 ? Math.max(...tasks.map((t) => t.position)) + 1 : 0
}

export function useAllTasks(limit = 200) {
  const { data: tasksData } = trpc.tasks.list.useInfiniteQuery(
    { limit },
    { getNextPageParam: (p) => p.nextCursor }
  )
  return useMemo(() => tasksData?.pages.flatMap((p) => p.items) ?? [], [tasksData])
}
