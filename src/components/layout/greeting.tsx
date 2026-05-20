"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/components/providers"
import { motion } from "framer-motion"
import { trpc } from "@/lib/trpc"

export function Greeting() {
  const { user, isGuest } = useAuth()
  const [time, setTime] = useState("")
  const [greeting, setGreeting] = useState("")

  const { data: settings } = trpc.settings.get.useQuery(undefined, {
    staleTime: 60_000,
    enabled: !isGuest,
  })

  const clockFormat = settings?.clockFormat ?? "24h"

  useEffect(() => {
    function update() {
      const now = new Date()
      const h = now.getHours()
      const timeStr = now.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        hour12: clockFormat === "12h",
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
  }, [clockFormat])

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="select-none"
    >
      <div className="flex flex-col">
        <span className="text-7xl font-extralight tracking-tighter text-foreground/80 tabular-nums drop-shadow-2xl">
          {time}
        </span>
        <div className="flex items-center gap-3 mt-2">
          <div className="h-px w-8 bg-primary/30" />
          <p className="text-sm text-foreground/50 font-light tracking-widest uppercase">
            {greeting}{user?.name ? `, ${user.name}` : isGuest ? "" : ""}
          </p>
        </div>
      </div>
    </motion.div>
  )
}
