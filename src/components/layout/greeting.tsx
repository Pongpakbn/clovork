"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/components/providers"

export function Greeting() {
  const { user } = useAuth()
  const [time, setTime] = useState("")
  const [greeting, setGreeting] = useState("")

  useEffect(() => {
    function update() {
      const now = new Date()
      const h = now.getHours()
      const timeStr = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })

      let g = "Good evening"
      if (h < 12) g = "Good morning"
      else if (h < 17) g = "Good afternoon"

      setTime(timeStr)
      setGreeting(g)
    }

    update()
    const interval = setInterval(update, 30_000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="absolute top-6 left-6 z-20 select-none">
      <p className="text-5xl font-extralight tracking-tight text-foreground/70 tabular-nums drop-shadow-sm">
        {time}
      </p>
      <p className="text-sm text-foreground/40 mt-1 font-light">
        {greeting}{user?.name ? `, ${user.name}` : ""}
      </p>
    </div>
  )
}
