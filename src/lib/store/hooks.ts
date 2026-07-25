"use client"

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import * as db from "./collections"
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

// ---------------------------------------------------------------------------
// Writes (mutate then invalidate the affected query keys).
// mutationFn returns a Promise (React Query requirement) even though the
// underlying store writes are synchronous.
// ---------------------------------------------------------------------------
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
