import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Split a remaining-seconds count into zero-padded MM:SS parts. */
export function splitClock(totalSeconds: number): [string, string] {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return [String(minutes).padStart(2, "0"), String(seconds).padStart(2, "0")]
}
