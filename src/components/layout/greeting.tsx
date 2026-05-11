"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/components/providers"
import { motion, AnimatePresence } from "framer-motion"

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
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="select-none"
    >
      <div className="flex flex-col">
        <span className="text-4xl font-extralight tracking-tighter text-foreground/80 tabular-nums drop-shadow-2xl">
          {time}
        </span>
        <div className="flex items-center gap-3 mt-1">
          <div className="h-px w-6 bg-primary/30" />
          <p className="text-[10px] text-foreground/50 font-light tracking-widest uppercase">
            {greeting}{user?.name ? `, ${user.name}` : ""}
          </p>
        </div>
      </div>
    </motion.div>
  )
}
