"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import * as db from "./collections"
import * as stats from "./stats"
import { listAchievements } from "./achievements"
import { qk } from "./query-keys"
import type { Settings } from "./types"

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------
export function useSettingsQuery() {
  return useQuery({ queryKey: qk.settings, queryFn: () => db.getSettings() })
}
export function useUserName() {
  return useQuery({ queryKey: ["userName"] as const, queryFn: () => db.getUserName() })
}
export function useColumns() {
  return useQuery({ queryKey: qk.columns, queryFn: () => db.listColumns() })
}
export function useTasks() {
  return useQuery({ queryKey: qk.tasks, queryFn: () => db.listTasks() })
}
export function useTags() {
  return useQuery({ queryKey: qk.tags, queryFn: () => db.listTags() })
}
export function useTodaySessions() {
  return useQuery({ queryKey: qk.sessions.today, queryFn: () => db.listTodaySessions() })
}
export function useAchievements() {
  return useQuery({ queryKey: qk.achievements, queryFn: () => listAchievements() })
}
export function useTasksByDateRange(startDate: string, endDate: string) {
  return useQuery({
    queryKey: ["tasks", "range", startDate, endDate] as const,
    queryFn: () => db.getTasksByDateRange(startDate, endDate),
  })
}
export function useSessionsByDateRange(startDate: string, endDate: string) {
  return useQuery({
    queryKey: ["sessions", "range", startDate, endDate] as const,
    queryFn: () => db.getSessionsByDateRange(startDate, endDate),
  })
}

// Stats
export function useStatToday() {
  return useQuery({ queryKey: qk.stats.today, queryFn: () => stats.getToday() })
}
export function useStatWeek() {
  return useQuery({ queryKey: qk.stats.week, queryFn: () => stats.getWeek() })
}
export function useStatStreak() {
  return useQuery({ queryKey: qk.stats.streak, queryFn: () => stats.getStreak() })
}
export function useWeekReview() {
  return useQuery({ queryKey: qk.stats.weekReview, queryFn: () => stats.getWeekReview() })
}
export function useTagDistribution() {
  return useQuery({ queryKey: qk.stats.tagDistribution, queryFn: () => stats.getTagDistribution() })
}
export function useStatMonth(year?: number, month?: number) {
  const now = new Date()
  const y = year ?? now.getFullYear()
  const m = month ?? now.getMonth()
  return useQuery({ queryKey: qk.stats.month(y, m), queryFn: () => stats.getMonth(y, m) })
}
export function useStatYear(year?: number) {
  const now = new Date()
  const y = year ?? now.getFullYear()
  return useQuery({ queryKey: qk.stats.year(y), queryFn: () => stats.getYear(y) })
}

// ---------------------------------------------------------------------------
// Writes (mutate then invalidate the affected query keys).
// mutationFn returns a Promise (React Query requirement) even though the
// underlying store writes are synchronous.
// ---------------------------------------------------------------------------
export function useCreateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Parameters<typeof db.createTask>[0]) => db.createTask(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tasks }),
  })
}

export function useMoveTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Parameters<typeof db.moveTask>[0]) => db.moveTask(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tasks }),
  })
}

export function useUpdateTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; patch: Parameters<typeof db.updateTask>[1] }) =>
      db.updateTask(vars.id, vars.patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tasks }),
  })
}

export function useDeleteTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      db.deleteTask(id)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tasks }),
  })
}

export function useProcessRecurring() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => db.processRecurring(),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.tasks }),
  })
}

export function useStartSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: Parameters<typeof db.startSession>[0]) => db.startSession(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions.all }),
  })
}

export function useCompleteSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => db.completeSession(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.tasks })
      qc.invalidateQueries({ queryKey: qk.sessions.all })
      qc.invalidateQueries({ queryKey: qk.stats.all })
      qc.invalidateQueries({ queryKey: qk.achievements })
    },
  })
}

export function useAbandonSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      db.abandonSession(id)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions.all }),
  })
}

export function useAddSessionNote() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (vars: { id: string; note?: string | null; mood?: string | null }) => {
      db.addSessionNote(vars.id, vars.note, vars.mood)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.sessions.all }),
  })
}

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Partial<Settings>) => db.updateSettings(patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.settings }),
  })
}

export function useUpdateUserName() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (name: string) => {
      db.setUserName(name)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["userName"] as const }),
  })
}

export function useImportAll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (data: string) => {
      const { importAll } = await import("./backup")
      return importAll(data)
    },
    onSuccess: () => qc.invalidateQueries(),
  })
}
