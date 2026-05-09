"use client"

import { animate, motion, useMotionValue } from "framer-motion"
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { ThemeColors } from "@/lib/themes"

interface FlipDigitProps {
  value: number
  className?: string
  theme?: ThemeColors
}

export function FlipDigit({ value, className, theme }: FlipDigitProps) {
  const prevValueRef = useRef(value)
  const rotateX = useMotionValue(0)
  const [isFlipping, setIsFlipping] = useState(false)
  const [bottomValue, setBottomValue] = useState(value)

  // Themed styles with defaults
  const digitBg = theme?.digitBg ?? "linear-gradient(to bottom, #2a2a3a 0%, #1a1a2a 100%)"
  const digitColor = theme?.digitColor ?? "#eee"
  const divider = theme?.divider ?? "rgba(0,0,0,0.6)"
  const flipCardBg = theme?.flipCardBg ?? "linear-gradient(to bottom, #3a3a4a 0%, #2a2a3a 100%)"
  const sheen = theme?.sheen ?? "rgba(255,255,255,0.08)"
  const shadowColor = theme?.shadow ?? "rgba(0,0,0,0.4)"

  useEffect(() => {
    if (value !== prevValueRef.current) {
      setIsFlipping(true)
      // Bottom card shows the new value immediately (revealed when top card flips down)
      setBottomValue(value)

      const controls = animate(rotateX, [0, -90, 0], {
        duration: 0.6,
        ease: [0.4, 0, 0.2, 1],
      })

      const timeout = setTimeout(() => {
        rotateX.set(0)
        prevValueRef.current = value
        setIsFlipping(false)
      }, 600)

      return () => {
        controls.stop()
        clearTimeout(timeout)
      }
    }
  }, [value])

  // Shadow: max at -45deg (middle of flip), zero at start/end
  const shadowOpacity = useMotionValue(0)
  useEffect(() => {
    if (isFlipping) {
      const sub = rotateX.on("change", (v) => {
        // Opacity peaks at -45deg (middle of flip)
        const progress = Math.abs(v) / 45
        shadowOpacity.set(Math.min(progress, 1) * 0.6)
      })
      return sub
    } else {
      shadowOpacity.set(0)
    }
  }, [isFlipping])


  const sheenStyle = {
    background: `linear-gradient(to bottom, ${sheen}, transparent)`,
  }

  const shadowStyle = {
    background: `linear-gradient(to top, ${shadowColor}, transparent)`,
  }

  return (
    <div
      className={cn("relative w-16 h-24", className)}
      style={{ perspective: 400 }}
    >
      {/* Shadow cast by the flipping top card */}
      <motion.div
        className="pointer-events-none absolute left-2 right-2"
        style={{
          bottom: "0",
          height: "50%",
          background: "rgba(0,0,0,0.3)",
          filter: "blur(3px)",
          scaleY: 0.5,
          opacity: shadowOpacity,
          transformOrigin: "top",
          borderRadius: "0 0 0.125em 0.125em",
        }}
      />

      {/* Top half — flips DOWN (hinge at top edge) */}
      <motion.div
        className="absolute left-0 right-0 top-0 overflow-hidden"
        style={{
          height: "50%",
          perspective: 400,
          transformStyle: "preserve-3d",
        }}
      >
        <motion.div
          className="absolute inset-0 flex items-start justify-center pt-px rounded"
          style={{
            rotateX,
            transformStyle: "preserve-3d",
            background: digitBg,
            backfaceVisibility: "hidden",
            WebkitBackfaceVisibility: "hidden",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1), inset 0 -1px 0 rgba(0,0,0,0.4)",
            borderRadius: "0.125em 0.125em 0 0",
          }}
        >
          {/* Front face of flipping top card */}
          <span
            className="text-5xl font-bold font-mono select-none leading-none pt-0.5"
            style={{ color: digitColor }}
          >
            {prevValueRef.current}
          </span>
          {/* Sheen on top card */}
          <div
            className="pointer-events-none absolute inset-0 rounded"
            style={sheenStyle}
          />
        </motion.div>
      </motion.div>

      {/* Bottom half — static, shows the NEW value */}
      <div
        className="absolute left-0 right-0 bottom-0 flex items-end justify-center overflow-hidden rounded"
        style={{
          height: "50%",
          background: digitBg,
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.4)",
          borderRadius: "0 0 0.125em 0.125em",
        }}
      >
        <span
          className="text-5xl font-bold font-mono select-none leading-none pb-0.5"
          style={{ color: digitColor }}
        >
          {bottomValue}
        </span>
        {/* Bottom shadow on bottom card */}
        <div
          className="pointer-events-none absolute inset-0 rounded"
          style={shadowStyle}
        />
      </div>

      {/* Center divider line */}
      <div
        className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 z-10"
        style={{
          height: 2,
          background: divider,
          boxShadow: "0 1px 2px rgba(0,0,0,0.5)",
        }}
      />

      {/* Top sheen overlay on the whole card */}
      <div
        className="pointer-events-none absolute left-0 right-0 top-0 h-1/2 rounded-t"
        style={{
          background: `linear-gradient(to bottom, ${sheen}, transparent 60%)`,
          borderRadius: "0.125em 0.125em 0 0",
        }}
      />
    </div>
  )
}
