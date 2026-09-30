import type { Metadata } from "next"
import { TimerView } from "./timer-view"

export const metadata: Metadata = {
  title: "Timer · Clovork",
}

export default function TimerPage() {
  return <TimerView />
}
