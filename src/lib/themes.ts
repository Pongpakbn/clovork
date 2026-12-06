export interface ThemeColors {
  label: string
  digitBg: string
  digitColor: string
  divider: string
  shadow: string
  // Accent for the progress bar — richer than digitColor so it stays
  // readable as a thin fill on both light and dark muted tracks.
  progress: string
}

export type TimerThemeType = "default" | "midnight" | "sakura" | "forest" | "ocean" | "sunset" | "seasonal"

export const TIMER_THEMES: Record<TimerThemeType, ThemeColors & { name: string; emoji: string }> = {
  default: {
    name: "Default",
    emoji: "⬛",
    label: "text-primary",
    digitBg: "#101010",
    digitColor: "#b7b7b7",
    divider: "#101010",
    shadow: "rgba(0,0,0,0.3)",
    // Follows the app's own accent, so the default theme's bar looks
    // unchanged from when it was hard-coded to bg-primary.
    progress: "hsl(var(--primary))",
  },
  midnight: {
    name: "Midnight",
    emoji: "🌙",
    label: "text-blue-300",
    digitBg: "#0a0e1a",
    digitColor: "#7c8dbf",
    divider: "#0f1530",
    shadow: "rgba(60,80,160,0.25)",
    progress: "#6b84d1",
  },
  sakura: {
    name: "Sakura",
    emoji: "🌸",
    label: "text-pink-300",
    digitBg: "#1a0f14",
    digitColor: "#d4909e",
    divider: "#2a1520",
    shadow: "rgba(200,120,150,0.2)",
    progress: "#e28aa0",
  },
  forest: {
    name: "Forest",
    emoji: "🌲",
    label: "text-green-300",
    digitBg: "#0a1a0f",
    digitColor: "#7cbf8a",
    divider: "#0f2a15",
    shadow: "rgba(60,160,80,0.2)",
    progress: "#57b06b",
  },
  ocean: {
    name: "Ocean",
    emoji: "🌊",
    label: "text-cyan-300",
    digitBg: "#0a1520",
    digitColor: "#7cb8bf",
    divider: "#0f2030",
    shadow: "rgba(60,160,200,0.2)",
    progress: "#4fb3c4",
  },
  sunset: {
    name: "Sunset",
    emoji: "🌅",
    label: "text-orange-300",
    digitBg: "#1a100a",
    digitColor: "#bfa07c",
    divider: "#2a180f",
    shadow: "rgba(200,140,60,0.2)",
    progress: "#e09a5f",
  },
  seasonal: {
    name: "Seasonal",
    emoji: "🍂",
    label: "text-amber-300",
    digitBg: "#1a150a",
    digitColor: "#bfaa7c",
    divider: "#2a2010",
    shadow: "rgba(180,160,60,0.2)",
    progress: "#d4a842",
  },
}

export function getTimerTheme(type: TimerThemeType): ThemeColors {
  const theme = TIMER_THEMES[type]
  return {
    label: theme.label,
    digitBg: theme.digitBg,
    digitColor: theme.digitColor,
    divider: theme.divider,
    shadow: theme.shadow,
    progress: theme.progress,
  }
}
