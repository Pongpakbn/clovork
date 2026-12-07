"use client"

import type { CSSProperties } from "react"

/**
 * A person sitting cross-legged and taking a slow breath, in the niyam-notionaly gallery style:
 * generated as a raster with the skill, then split into ink-only layers (public/breathing/*.webp)
 * that are painted in currentColor through alpha masks, so there is no fill or background and the
 * see-through dialog shows behind it. `breath` is 0 (exhaled, eyes open) to 1 (full breath in:
 * chest up, head lifted, eyes closed); `phase` shows the air lines. Movement is CSS driven by
 * --breath and data-phase (rules in globals.css under .clovork-breathing-cat).
 *
 * Built from stacked HTML layers (CSS masks, clip-path polygons, transforms) rather than SVG: SVG
 * transforms are redrawn by the CPU on every frame of every transition, while transform and
 * opacity on HTML layers run on the GPU compositor, so the figure moves without repainting.
 * All geometry is in percent of the box (from the 120-unit source drawing), so it scales freely.
 * Source: icon-drafts/gpt-cat/loading-breathe/v13/.
 */

const CLIP = {
  torso: "polygon(0% 0%, 100% 0%, 100% 53.333%, 56.667% 53.333%, 56.667% 59.167%, 59% 62.5%, 59% 100%, 41.333% 100%, 41.333% 62.5%, 42.5% 59.167%, 42.917% 53.333%, 0% 53.333%)",
  wristLeft: "polygon(0% 53.333%, 42.917% 53.333%, 42.5% 59.167%, 41.333% 62.5%, 41.333% 100%, 0% 100%)",
  wristRight: "polygon(56.667% 53.333%, 100% 53.333%, 100% 100%, 59% 100%, 59% 62.5%, 56.667% 59.167%)",
  headUpper: "polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, 45.833% 39.25%, 55.833% 39.25%, 58.333% 40.833%, 58.333% 45.833%, 43.333% 45.833%, 43.333% 40.833%, 45.833% 39.25%)",
  neckClip: "polygon(42.5% 39.083%, 59.167% 39.083%, 59.167% 49.167%, 42.5% 49.167%)",
  neck: "polygon(45.833% 39.083%, 55.833% 39.083%, 58.333% 40.833%, 58.333% 45.833%, 43.333% 45.833%, 43.333% 40.833%)",
}

// Air lines: path in the 120-unit drawing, how far it drifts (percent of the box), start delay.
const AIR_IN = [
  { d: "M25.3 35.2 Q27.7 36.1 28.7 36.5 L29.8 36.8 29.8 36.8 Q27.9 35.3 26.6 35.2 L25.3 35.2 Z", shift: "2.917%", delay: "0s" },
  { d: "M94.7 35.2 Q92.1 35.3 91.1 36.0 L90.2 36.8 90.2 36.8 Q92.3 36.1 93.5 35.7 L94.7 35.2 Z", shift: "-2.917%", delay: "0s" },
  { d: "M24.1 41.7 Q27.0 41.8 28.3 41.7 L29.6 41.6 29.6 41.6 Q27.0 40.8 25.5 41.3 L24.1 41.7 Z", shift: "3.167%", delay: ".32s" },
  { d: "M95.9 41.7 Q93.0 40.8 91.7 41.2 L90.4 41.6 90.4 41.6 Q93.0 41.8 94.4 41.7 L95.9 41.7 Z", shift: "-3.167%", delay: ".32s" },
]
const AIR_OUT = [
  { d: "M32.2 41.6 Q29.1 42.0 28.3 42.9 L27.4 43.8 27.4 43.8 Q29.5 42.8 30.8 42.2 L32.2 41.6 Z", shift: "-3.833%", delay: "0s" },
  { d: "M87.8 41.6 Q90.5 42.8 91.6 43.3 L92.6 43.8 92.6 43.8 Q90.9 42.0 89.3 41.8 L87.8 41.6 Z", shift: "3.833%", delay: "0s" },
  { d: "M31.4 46.7 Q29.0 47.3 28.2 48.4 L27.4 49.4 27.4 49.4 Q29.4 48.1 30.4 47.4 L31.4 46.7 Z", shift: "-3.25%", delay: ".37s" },
  { d: "M88.6 46.7 Q90.6 48.1 91.6 48.7 L92.6 49.4 92.6 49.4 Q91.0 47.3 89.8 47.0 L88.6 46.7 Z", shift: "3.25%", delay: ".37s" },
]

function Ink({ src, className = "", style }: { src: string; className?: string; style?: CSSProperties }) {
  return <div className={`breath-layer breath-ink ${className}`} style={{ maskImage: `url(/breathing/${src}.webp)`, WebkitMaskImage: `url(/breathing/${src}.webp)`, ...style }} />
}

function Air({ lines, className }: { lines: typeof AIR_IN; className: string }) {
  return (
    <div className={`breath-layer ${className}`} aria-hidden>
      {lines.map(l => (
        <div key={l.d} className="breath-layer breath-air-line" style={{ "--shift": l.shift, "--delay": l.delay } as CSSProperties}>
          <svg viewBox="0 0 120 120" className="size-full" fill="currentColor">
            <path d={l.d} />
          </svg>
        </div>
      ))}
    </div>
  )
}

export function BreathingCat({ breath, phase = "idle", className }: { breath: number; phase?: "inhale" | "hold" | "exhale" | "idle"; className?: string }) {
  return (
    <div
      role="img"
      aria-label="Person sitting cross-legged and breathing slowly"
      data-phase={phase}
      className={`clovork-breathing-cat ${className ?? ""}`}
      style={{ "--breath": Math.min(1, Math.max(0, breath)) } as CSSProperties}
    >
      <Ink src="legs" />
      <div className="breath-layer breath-chest breath-move">
        <Ink src="torso" style={{ clipPath: CLIP.torso }} />
        <div className="breath-layer" style={{ clipPath: CLIP.wristLeft }}>
          <Ink src="torso" className="breath-wrist breath-move" style={{ "--wrist-skew": "3.6deg" } as CSSProperties} />
        </div>
        <div className="breath-layer" style={{ clipPath: CLIP.wristRight }}>
          <Ink src="torso" className="breath-wrist breath-move" style={{ "--wrist-skew": "-3.6deg" } as CSSProperties} />
        </div>
      </div>
      <div className="breath-layer breath-head breath-move">
        <Ink src="head" style={{ clipPath: CLIP.headUpper }} />
        <div className="breath-layer" style={{ clipPath: CLIP.neckClip }}>
          <Ink src="head" className="breath-neck breath-move" style={{ clipPath: CLIP.neck }} />
        </div>
        <Ink src="eyes-open" className="breath-eyes-open breath-move" />
        <Ink src="eyes-shut" className="breath-eyes-shut breath-move" />
      </div>
      <Air lines={AIR_IN} className="breath-air-in breath-move" />
      <Air lines={AIR_OUT} className="breath-air-out breath-move" />
    </div>
  )
}
