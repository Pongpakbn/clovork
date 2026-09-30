"use client"

import { memo, useEffect, useRef, useState } from "react"
import type { ThemeColors } from "@/lib/themes"

interface FlipDigitProps {
  value: number
  theme?: ThemeColors
}

const HALF_DUR = 350

interface DigitCellProps {
  digit: number
  isTop: boolean
  color: string
  halfH: string
  fullH: string
  style?: React.CSSProperties
}

function DigitCell({ digit, isTop, color, halfH, fullH, style }: DigitCellProps) {
  return (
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
      <span style={{
        fontSize: "clamp(60px, 12vw, 160px)",
        fontWeight: 400,
        color,
        fontVariantNumeric: "tabular-nums",
        fontFamily: "var(--font-bebas-neue), 'SF Pro Display', system-ui, sans-serif",
        lineHeight: 1,
        userSelect: "none",
        letterSpacing: "-0.01em",
      }}>
        {digit}
      </span>
    </div>
  )
}

// Memoized: the timer re-renders every second, but only the digit whose
// value changed should re-render (and remount its flaps) — the other three
// skip entirely.
export const FlipDigit = memo(function FlipDigit({ value, theme }: FlipDigitProps) {
  const prevRef = useRef(value)
  const [from, setFrom] = useState(value)
  const [to, setTo] = useState(value)
  const [animating, setAnimating] = useState(false)
  // Bumped on every animation start. The flaps are keyed on it so a value
  // that lands while a flip is still running REMOUNTS them — an unchanged
  // inline animation string would leave the finished keyframes frozen and
  // the digit would pop with no flip at all.
  const [epoch, setEpoch] = useState(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const bg = theme?.digitBg ?? "#151020"
  const col = theme?.digitColor ?? "#c4b5fd"
  const divCol = theme?.divider ?? "#1a1228"
  const shadow = theme?.shadow ?? "rgba(120,80,200,0.25)"

  const halfH = "clamp(40px, 8vw, 100px)"
  const fullH = "clamp(80px, 16vw, 200px)"
  const w = "clamp(55px, 10vw, 140px)"
  const rad = "clamp(6px, 0.8vw, 12px)"

  useEffect(() => {
    const prev = prevRef.current
    if (value === prev) return
    prevRef.current = value

    if (timerRef.current) clearTimeout(timerRef.current)

    setFrom(prev)
    setTo(value)
    setAnimating(true)
    setEpoch(e => e + 1)

    timerRef.current = setTimeout(() => {
      setFrom(value)
      setAnimating(false)
    }, HALF_DUR * 2 + 80)

    return () => { if (timerRef.current) clearTimeout(timerRef.current) }
  }, [value])

  const cardStyle = (isTop: boolean): React.CSSProperties => ({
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

  return (
    <div
      className="relative shrink-0"
      style={{
        width: w,
        height: fullH,
        perspective: 800,
        boxShadow: `0 4px 16px ${shadow}`,
        borderRadius: rad,
      }}
    >
      {/* Static top — new value */}
      <div style={cardStyle(true)}>
        <DigitCell digit={to} isTop color={col} halfH={halfH} fullH={fullH} />
      </div>

      {/* Static bottom — old value (covered by lower flap when animating) */}
      <div style={cardStyle(false)}>
        <DigitCell digit={from} isTop={false} color={col} halfH={halfH} fullH={fullH} />
      </div>

      {/* Upper flap — old top folds down toward viewer */}
      {animating && (
        <div key={`top-${epoch}`} style={{
          position: "absolute",
          left: 0, right: 0,
          top: 0,
          height: halfH,
          overflow: "hidden",
          background: bg,
          borderRadius: `${rad} ${rad} 0 0`,
          transformOrigin: "bottom center",
          backfaceVisibility: "hidden",
          willChange: "transform",
          animation: `flip-top ${HALF_DUR}ms ease-in forwards`,
          zIndex: 3,
        }}>
          <DigitCell digit={from} isTop color={col} halfH={halfH} fullH={fullH} />
        </div>
      )}

      {/* Lower flap — new bottom unfolds into place */}
      {animating && (
        <div key={`bottom-${epoch}`} style={{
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
          willChange: "transform",
          animation: `flip-bottom ${HALF_DUR}ms ease-out ${HALF_DUR}ms forwards`,
          zIndex: 3,
        }}>
          <DigitCell digit={to} isTop={false} color={col} halfH={halfH} fullH={fullH} />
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
})
