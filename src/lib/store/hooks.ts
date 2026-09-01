"use client"

import { useQuery } from "@tanstack/react-query"
import * as db from "./collections"
import { qk } from "./query-keys"

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------
export function useSettingsQuery() {
  // localStorage-backed: the data only ever changes through our own writes,
  // which invalidate the query — it can't go stale on its own, so skip the
  // refetch churn on remount/reconnect.
  return useQuery({
    queryKey: qk.settings,
    queryFn: () => db.getSettings(),
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnReconnect: false,
  })
}
