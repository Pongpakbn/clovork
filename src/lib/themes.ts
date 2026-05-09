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
  flipCardBg: string
  sheen: string
  shadow: string
}

export const timerThemes: Record<TimerTheme, ThemeColors> = {
  default: {
    circle: "stroke-primary",
    circleBg: "stroke-muted",
    bgGradient: "from-background to-muted/30",
    accent: "text-primary",
    label: "text-primary",
    digitBg: "linear-gradient(to bottom, #2a2a3a 0%, #1a1a2a 100%)",
    digitColor: "#eee",
    divider: "rgba(0,0,0,0.6)",
    flipCardBg: "linear-gradient(to bottom, #3a3a4a 0%, #2a2a3a 100%)",
    sheen: "rgba(255,255,255,0.08)",
    shadow: "rgba(0,0,0,0.4)",
  },
  midnight: {
    circle: "stroke-violet-400",
    circleBg: "stroke-violet-900/30",
    bgGradient: "from-slate-950 via-violet-950 to-slate-950",
    accent: "text-violet-400",
    label: "text-violet-400",
    digitBg: "linear-gradient(to bottom, #1e1035 0%, #140d26 100%)",
    digitColor: "#c4b5fd",
    divider: "rgba(0,0,0,0.7)",
    flipCardBg: "linear-gradient(to bottom, #2d1b55 0%, #1e1035 100%)",
    sheen: "rgba(167,139,250,0.08)",
    shadow: "rgba(76,29,149,0.4)",
  },
  sakura: {
    circle: "stroke-pink-400",
    circleBg: "stroke-pink-200/30",
    bgGradient: "from-pink-50 via-rose-50 to-pink-50",
    accent: "text-pink-500",
    label: "text-pink-400",
    digitBg: "linear-gradient(to bottom, #fce7f3 0%, #fbcfe8 100%)",
    digitColor: "#be185d",
    divider: "rgba(190,24,93,0.2)",
    flipCardBg: "linear-gradient(to bottom, #fda4af 0%, #fce7f3 100%)",
    sheen: "rgba(255,255,255,0.6)",
    shadow: "rgba(190,24,93,0.15)",
  },
  forest: {
    circle: "stroke-green-400",
    circleBg: "stroke-green-900/30",
    bgGradient: "from-green-950 via-emerald-950 to-green-950",
    accent: "text-green-400",
    label: "text-green-400",
    digitBg: "linear-gradient(to bottom, #14532d 0%, #052e16 100%)",
    digitColor: "#86efac",
    divider: "rgba(0,0,0,0.6)",
    flipCardBg: "linear-gradient(to bottom, #166534 0%, #14532d 100%)",
    sheen: "rgba(134,239,172,0.08)",
    shadow: "rgba(5,46,22,0.5)",
  },
  ocean: {
    circle: "stroke-blue-400",
    circleBg: "stroke-blue-900/30",
    bgGradient: "from-blue-950 via-cyan-950 to-blue-950",
    accent: "text-blue-400",
    label: "text-blue-400",
    digitBg: "linear-gradient(to bottom, #0c4a6e 0%, #082f49 100%)",
    digitColor: "#7dd3fc",
    divider: "rgba(0,0,0,0.6)",
    flipCardBg: "linear-gradient(to bottom, #0369a1 0%, #0c4a6e 100%)",
    sheen: "rgba(125,211,252,0.08)",
    shadow: "rgba(8,47,73,0.5)",
  },
  sunset: {
    circle: "stroke-orange-400",
    circleBg: "stroke-orange-900/30",
    bgGradient: "from-orange-950 via-amber-950 to-orange-950",
    accent: "text-orange-400",
    label: "text-orange-400",
    digitBg: "linear-gradient(to bottom, #7c2d12 0%, #431407 100%)",
    digitColor: "#fdba74",
    divider: "rgba(0,0,0,0.6)",
    flipCardBg: "linear-gradient(to bottom, #9a3412 0%, #7c2d12 100%)",
    sheen: "rgba(253,186,116,0.08)",
    shadow: "rgba(67,20,7,0.5)",
  },
  seasonal: {
    circle: "stroke-primary",
    circleBg: "stroke-muted",
    bgGradient: "from-background to-muted/30",
    accent: "text-primary",
    label: "text-primary",
    digitBg: "linear-gradient(to bottom, #2a2a3a 0%, #1a1a2a 100%)",
    digitColor: "#eee",
    divider: "rgba(0,0,0,0.6)",
    flipCardBg: "linear-gradient(to bottom, #3a3a4a 0%, #2a2a3a 100%)",
    sheen: "rgba(255,255,255,0.08)",
    shadow: "rgba(0,0,0,0.4)",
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
