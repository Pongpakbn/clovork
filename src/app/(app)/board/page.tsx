"use client"

import { Board } from "@/components/kanban/board"
import { DueDateAlert } from "@/components/kanban/due-date-alert"

export default function BoardPage() {
  return (
    <>
      <DueDateAlert />
      <Board />
    </>
  )
}
