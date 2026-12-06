"use client"

import { useId } from "react"

/**
 * A person sitting cross-legged and taking a slow breath, in the niyam-notionaly gallery style:
 * generated as a raster with the skill, then split into ink-only layers (public/breathing/*.webp)
 * that are painted in currentColor through alpha masks, so there is no fill or background and the
 * see-through dialog shows behind it. `breath` is 0 (exhaled, eyes open) to 1 (full breath in:
 * chest up, head lifted, eyes closed); `phase` shows the air lines. Movement is CSS driven by
 * --breath and data-phase (rules in globals.css under .clovork-breathing-cat).
 * Source: icon-drafts/gpt-cat/loading-breathe/v13/.
 */
export function BreathingCat({ breath, phase = "idle", className }: { breath: number; phase?: "inhale" | "hold" | "exhale" | "idle"; className?: string }) {
  const uid = useId().replace(/:/g, "")
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 120 120"
      fill="currentColor"
      role="img"
      aria-label="Person sitting cross-legged and breathing slowly"
      data-phase={phase}
      className={`clovork-breathing-cat ${className ?? ""}`}
      style={{ "--breath": Math.min(1, Math.max(0, breath)) } as React.CSSProperties}
    >
<defs>
    <mask id={`m-legs-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" style={{ maskType: "alpha" }}>
      <image href="/breathing/legs.webp" width="120" height="120"/>
    </mask>
    <mask id={`m-torso-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" style={{ maskType: "alpha" }}>
      <image href="/breathing/torso.webp" width="120" height="120"/>
    </mask>
    <mask id={`m-head-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" style={{ maskType: "alpha" }}>
      <image href="/breathing/head.webp" width="120" height="120"/>
    </mask>
    <mask id={`m-eyes-open-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" style={{ maskType: "alpha" }}>
      <image href="/breathing/eyes-open.webp" width="120" height="120"/>
    </mask>
    <mask id={`m-eyes-shut-${uid}`} maskUnits="userSpaceOnUse" x="0" y="0" width="120" height="120" style={{ maskType: "alpha" }}>
      <image href="/breathing/eyes-shut.webp" width="120" height="120"/>
    </mask>
  </defs>
  <rect width="120" height="120" fill="currentColor" mask={`url(#m-legs-${uid})`}/>
  <g className="breath-chest yawn-motion">
    <g className="breath-torso-body">
      <rect width="120" height="120" fill="currentColor" mask={`url(#m-torso-${uid})`}/>
    </g>
    <g className="breath-wrist-left" style={{ "--wrist-skew": "3.6deg" } as React.CSSProperties}>
      <rect className="yawn-motion" width="120" height="120" fill="currentColor" mask={`url(#m-torso-${uid})`}/>
    </g>
    <g className="breath-wrist-right" style={{ "--wrist-skew": "-3.6deg" } as React.CSSProperties}>
      <rect className="yawn-motion" width="120" height="120" fill="currentColor" mask={`url(#m-torso-${uid})`}/>
    </g>
  </g>
  <g className="breath-head yawn-motion">
    <g className="breath-head-upper">
      <rect width="120" height="120" fill="currentColor" mask={`url(#m-head-${uid})`}/>
    </g>
    <g className="breath-neck-clip">
      <g className="breath-neck yawn-motion">
        <rect width="120" height="120" fill="currentColor" mask={`url(#m-head-${uid})`}/>
      </g>
    </g>
    <g className="breath-eyes-open yawn-motion">
      <rect width="120" height="120" fill="currentColor" mask={`url(#m-eyes-open-${uid})`}/>
    </g>
    <g className="breath-eyes-shut yawn-motion">
      <rect width="120" height="120" fill="currentColor" mask={`url(#m-eyes-shut-${uid})`}/>
    </g>
  </g>
  <g className="breath-air-in yawn-motion" fill="currentColor" aria-hidden>
    <path d="M25.3 35.2 Q27.7 36.1 28.7 36.5 L29.8 36.8 29.8 36.8 Q27.9 35.3 26.6 35.2 L25.3 35.2 Z" style={{ "--d": "3.5px", "--delay": "0s" } as React.CSSProperties}/>
    <path d="M94.7 35.2 Q92.1 35.3 91.1 36.0 L90.2 36.8 90.2 36.8 Q92.3 36.1 93.5 35.7 L94.7 35.2 Z" style={{ "--d": "-3.5px", "--delay": "0s" } as React.CSSProperties}/>
    <path d="M24.1 41.7 Q27.0 41.8 28.3 41.7 L29.6 41.6 29.6 41.6 Q27.0 40.8 25.5 41.3 L24.1 41.7 Z" style={{ "--d": "3.8px", "--delay": ".32s" } as React.CSSProperties}/>
    <path d="M95.9 41.7 Q93.0 40.8 91.7 41.2 L90.4 41.6 90.4 41.6 Q93.0 41.8 94.4 41.7 L95.9 41.7 Z" style={{ "--d": "-3.8px", "--delay": ".32s" } as React.CSSProperties}/>
  </g>
  <g className="breath-air-out yawn-motion" fill="currentColor" aria-hidden>
    <path d="M32.2 41.6 Q29.1 42.0 28.3 42.9 L27.4 43.8 27.4 43.8 Q29.5 42.8 30.8 42.2 L32.2 41.6 Z" style={{ "--d": "-4.6px", "--delay": "0s" } as React.CSSProperties}/>
    <path d="M87.8 41.6 Q90.5 42.8 91.6 43.3 L92.6 43.8 92.6 43.8 Q90.9 42.0 89.3 41.8 L87.8 41.6 Z" style={{ "--d": "4.6px", "--delay": "0s" } as React.CSSProperties}/>
    <path d="M31.4 46.7 Q29.0 47.3 28.2 48.4 L27.4 49.4 27.4 49.4 Q29.4 48.1 30.4 47.4 L31.4 46.7 Z" style={{ "--d": "-3.9px", "--delay": ".37s" } as React.CSSProperties}/>
    <path d="M88.6 46.7 Q90.6 48.1 91.6 48.7 L92.6 49.4 92.6 49.4 Q91.0 47.3 89.8 47.0 L88.6 46.7 Z" style={{ "--d": "3.9px", "--delay": ".37s" } as React.CSSProperties}/>
  </g>
    </svg>
  )
}
