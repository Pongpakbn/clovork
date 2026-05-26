import { TRPCError } from "@trpc/server"

export function assertFound<T>(result: T[], label: string): T {
  if (!result.length) throw new TRPCError({ code: "NOT_FOUND", message: `${label} not found` })
  return result[0]!
}
