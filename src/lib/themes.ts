export interface ThemeColors {
  label: string
  digitBg: string
  digitColor: string
  divider: string
  shadow: string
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
  },
  midnight: {
    name: "Midnight",
    emoji: "🌙",
    label: "text-blue-300",
    digitBg: "#0a0e1a",
    digitColor: "#7c8dbf",
    divider: "#0f1530",
    shadow: "rgba(60,80,160,0.25)",
  },
  sakura: {
    name: "Sakura",
    emoji: "🌸",
    label: "text-pink-300",
    digitBg: "#1a0f14",
    digitColor: "#d4909e",
    divider: "#2a1520",
    shadow: "rgba(200,120,150,0.2)",
  },
  forest: {
    name: "Forest",
    emoji: "🌲",
    label: "text-green-300",
    digitBg: "#0a1a0f",
    digitColor: "#7cbf8a",
    divider: "#0f2a15",
    shadow: "rgba(60,160,80,0.2)",
  },
  ocean: {
    name: "Ocean",
    emoji: "🌊",
    label: "text-cyan-300",
    digitBg: "#0a1520",
    digitColor: "#7cb8bf",
    divider: "#0f2030",
    shadow: "rgba(60,160,200,0.2)",
  },
  sunset: {
    name: "Sunset",
    emoji: "🌅",
    label: "text-orange-300",
    digitBg: "#1a100a",
    digitColor: "#bfa07c",
    divider: "#2a180f",
    shadow: "rgba(200,140,60,0.2)",
  },
  seasonal: {
    name: "Seasonal",
    emoji: "🍂",
    label: "text-amber-300",
    digitBg: "#1a150a",
    digitColor: "#bfaa7c",
    divider: "#2a2010",
    shadow: "rgba(180,160,60,0.2)",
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
  }
}
