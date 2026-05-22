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
  digitBg: string
  digitColor: string
  divider: string
  shadow: string
}

// Pure black & white — all themes resolve to the same monochrome palette
const MONO = {
  circle: "stroke-primary",
  circleBg: "stroke-muted",
  bgGradient: "from-background to-muted/30",
  accent: "text-primary",
  label: "text-primary",
  digitBg: "#101010",
  digitColor: "#b7b7b7",
  divider: "#101010",
  shadow: "rgba(0,0,0,0.3)",
}

export const timerThemes: Record<TimerTheme, ThemeColors> = {
  default: { ...MONO },
  midnight: { ...MONO },
  sakura: { ...MONO },
  forest: { ...MONO },
  ocean: { ...MONO },
  sunset: { ...MONO },
  seasonal: { ...MONO },
}

export function getSeasonalTheme(): Exclude<TimerTheme, "seasonal"> {
  const month = new Date().getMonth()
  if (month >= 2 && month <= 4) return "sakura"
  if (month >= 5 && month <= 7) return "forest"
  if (month >= 8 && month <= 10) return "sunset"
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
