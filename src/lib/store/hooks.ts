"use client"

import { useQuery } from "@tanstack/react-query"
import * as db from "./collections"
import { qk } from "./query-keys"

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------
export function useSettingsQuery() {
  return useQuery({ queryKey: qk.settings, queryFn: () => db.getSettings() })
}
