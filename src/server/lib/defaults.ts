import { nanoid } from "nanoid"

export const DEFAULT_SETTINGS = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  sessionsBeforeLongBreak: 4,
  theme: "system" as const,
  timerTheme: "default" as const,
  lofiEnabled: false,
  lofiVolume: 50,
  rainEnabled: false,
  rainVolume: 50,
  cafeEnabled: false,
  cafeVolume: 50,
  fireEnabled: false,
  fireVolume: 50,
  dailyPomodoroGoal: 8,
  weeklyPomodoroGoal: 40,
  alarmSound: "chime",
  backgroundId: "cozy-room",
  customBackgroundUrl: null,
  autoStartTimer: false,
  notificationsEnabled: true,
  notifyWorkComplete: true,
  notifyBreakComplete: true,
  notifyIdleReminder: true,
  clockFormat: "24h" as const,
  sessionNoteFrequency: "occasionally" as const,
  mascot: "mario_yoshi" as const,
  autoBreathingAfterBreak: false,
} as const;

export function createDefaultColumns(userId: string) {
  return [
    { id: nanoid(), userId, title: "Backlog", position: 0, color: "#6b7280" },
    { id: nanoid(), userId, title: "To Do", position: 1, color: "#3b82f6" },
    { id: nanoid(), userId, title: "In Progress", position: 2, color: "#f59e0b" },
    { id: nanoid(), userId, title: "Done", position: 3, color: "#22c55e" },
  ]
}
