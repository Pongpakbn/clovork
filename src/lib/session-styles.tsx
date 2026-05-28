import { Brain, Coffee, Clock } from "lucide-react"

export const sessionIcons = {
  work: <Brain className="h-3 w-3" />,
  short_break: <Coffee className="h-3 w-3" />,
  long_break: <Clock className="h-3 w-3" />,
}

export const sessionColors = {
  work: "bg-primary text-primary-foreground",
  short_break: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  long_break: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
}

export const sessionLabels = {
  work: "Focus",
  short_break: "Short Break",
  long_break: "Long Break",
} as const
