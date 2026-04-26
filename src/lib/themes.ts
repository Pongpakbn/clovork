export type TimerTheme =
  | "default"
  | "midnight"
  | "sakura"
  | "forest"
  | "ocean"
  | "sunset"
  | "seasonal"

export interface ThemeColors {
  circle: string
  circleBg: string
  bgGradient: string
  accent: string
  label: string
}

export const timerThemes: Record<TimerTheme, ThemeColors> = {
  default: {
    circle: "stroke-primary",
    circleBg: "stroke-muted",
    bgGradient: "from-background to-muted/30",
    accent: "text-primary",
    label: "text-primary",
  },
  midnight: {
    circle: "stroke-violet-400",
    circleBg: "stroke-violet-900/30",
    bgGradient: "from-slate-950 via-violet-950 to-slate-950",
    accent: "text-violet-400",
    label: "text-violet-400",
  },
  sakura: {
    circle: "stroke-pink-400",
    circleBg: "stroke-pink-200/30",
    bgGradient: "from-pink-50 via-rose-50 to-pink-50",
    accent: "text-pink-500",
    label: "text-pink-400",
  },
  forest: {
    circle: "stroke-green-400",
    circleBg: "stroke-green-900/30",
    bgGradient: "from-green-950 via-emerald-950 to-green-950",
    accent: "text-green-400",
    label: "text-green-400",
  },
  ocean: {
    circle: "stroke-blue-400",
    circleBg: "stroke-blue-900/30",
    bgGradient: "from-blue-950 via-cyan-950 to-blue-950",
    accent: "text-blue-400",
    label: "text-blue-400",
  },
  sunset: {
    circle: "stroke-orange-400",
    circleBg: "stroke-orange-900/30",
    bgGradient: "from-orange-950 via-amber-950 to-orange-950",
    accent: "text-orange-400",
    label: "text-orange-400",
  },
  seasonal: {
    circle: "stroke-primary",
    circleBg: "stroke-muted",
    bgGradient: "from-background to-muted/30",
    accent: "text-primary",
    label: "text-primary",
  },
}

// Returns the effective theme based on current date
export function getSeasonalTheme(): Exclude<TimerTheme, "seasonal"> {
  const month = new Date().getMonth() // 0-indexed
  // Spring: Mar-May (2-4) → sakura
  if (month >= 2 && month <= 4) return "sakura"
  // Summer: Jun-Aug (5-7) → forest
  if (month >= 5 && month <= 7) return "forest"
  // Autumn: Sep-Nov (8-10) → sunset
  if (month >= 8 && month <= 10) return "sunset"
  // Winter: Dec-Feb (11, 0, 1) → midnight
  return "midnight"
}

export const SEASON_LABELS: Record<Exclude<TimerTheme, "seasonal">, string> = {
  default: "Default",
  midnight: "Midnight (Winter)",
  sakura: "Sakura (Spring)",
  forest: "Forest (Summer)",
  ocean: "Ocean",
  sunset: "Sunset (Autumn)",
}
