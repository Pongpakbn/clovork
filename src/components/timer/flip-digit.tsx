"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import type { ThemeColors } from "@/lib/themes"

interface FlipDigitProps {
  value: number
  className?: string
  theme?: ThemeColors
}

const HALF_DUR = 350

export function FlipDigit({ value, className, theme }: FlipDigitProps) {
  const prevRef = useRef(value)
  const [from, setFrom] = useState(value)
  const [to, setTo] = useState(value)
  const [animating, setAnimating] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const bg = theme?.digitBg ?? "#101010"
  const col = theme?.digitColor ?? "#b7b7b7"
  const divCol = theme?.divider ?? "#101010"
  const shadow = theme?.shadow ?? "rgba(0,0,0,0.3)"

  useEffect(() => {
    const prev = prevRef.current
    if (value === prev) return
    prevRef.current = value

    if (timerRef.current) clearTimeout(timerRef.current)

    setFrom(prev)
    setTo(value)
    setAnimating(true)

    // Upper flap: 350ms, lower flap: 350ms with 350ms delay = 700ms total + buffer
    timerRef.current = setTimeout(() => {
      setFrom(value)
      setAnimating(false)
    }, HALF_DUR * 2 + 80)

    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [value])

  const digitSpan = (): React.CSSProperties => ({
    fontSize: "clamp(60px, 12vw, 160px)",
    fontWeight: 400,
    color: col,
    fontVariantNumeric: "tabular-nums",
    fontFamily: "'Bebas Neue', 'SF Pro Display', system-ui, sans-serif",
    lineHeight: 1,
    userSelect: "none",
    letterSpacing: "-0.01em",
  })

  const halfH = "clamp(40px, 8vw, 100px)"
  const fullH = "clamp(80px, 16vw, 200px)"
  const w = "clamp(55px, 10vw, 140px)"
  const rad = "clamp(6px, 0.8vw, 12px)"

  const card = (isTop: boolean): React.CSSProperties => ({
    position: "absolute",
    left: 0, right: 0,
    height: halfH,
    ...(isTop ? { top: 0 } : { bottom: 0 }),
    overflow: "hidden",
    background: bg,
    borderRadius: isTop
      ? `${rad} ${rad} 0 0`
      : `0 0 ${rad} ${rad}`,
  })

  const Digit = ({ digit, isTop, style }: { digit: number; isTop: boolean; style?: React.CSSProperties }) => (
    <div
      style={{
        position: "absolute",
        left: 0, right: 0,
        height: fullH,
        top: isTop ? 0 : `calc(${halfH} * -1)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      <span style={digitSpan()}>{digit}</span>
    </div>
  )

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{
        width: w,
        height: fullH,
        perspective: 800,
        boxShadow: `0 4px 16px ${shadow}`,
        borderRadius: rad,
      }}
    >
      {/* Static top — new value */}
      <div style={card(true)}>
        <Digit digit={to} isTop />
      </div>

      {/* Static bottom — old value (covered by lower flap when animating) */}
      <div style={card(false)}>
        <Digit digit={from} isTop={false} />
      </div>

      {/* Upper flap — old top folds down toward viewer */}
      {animating && (
        <div style={{
          position: "absolute",
          left: 0, right: 0,
          top: 0,
          height: halfH,
          overflow: "hidden",
          background: bg,
          borderRadius: `${rad} ${rad} 0 0`,
          transformOrigin: "bottom center",
          backfaceVisibility: "hidden",
          animation: `flip-top ${HALF_DUR}ms ease-in forwards`,
          zIndex: 3,
        }}>
          <Digit digit={from} isTop />
        </div>
      )}

      {/* Lower flap — new bottom unfolds into place */}
      {animating && (
        <div style={{
          position: "absolute",
          left: 0, right: 0,
          bottom: 0,
          height: halfH,
          overflow: "hidden",
          background: bg,
          borderRadius: `0 0 ${rad} ${rad}`,
          transformOrigin: "top center",
          transform: "rotateX(90deg)",
          backfaceVisibility: "hidden",
          animation: `flip-bottom ${HALF_DUR}ms ease-out ${HALF_DUR}ms forwards`,
          zIndex: 3,
        }}>
          <Digit digit={to} isTop={false} />
        </div>
      )}

      {/* Center divider */}
      <div
        style={{
          position: "absolute",
          left: 0, right: 0,
          top: "calc(50% - 0.5px)",
          height: 1,
          background: divCol,
          zIndex: 20,
        }}
      />
    </div>
  )
}
