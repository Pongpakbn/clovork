"use client"

import { cn } from "@/lib/utils"

type PlantType = "tree" | "flower" | "bush" | "succulent"
type PlantStage = 1 | 2 | 3 | 4

interface PlantRendererProps {
  type: PlantType
  stage: PlantStage
  className?: string
}

const STAGE_SCALE: Record<PlantStage, number> = {
  1: 0.35,
  2: 0.55,
  3: 0.8,
  4: 1,
}

export function PlantRenderer({ type, stage, className }: PlantRendererProps) {
  const scale = STAGE_SCALE[stage]

  const renderPlant = () => {
    if (type === "tree") {
      return (
        <svg viewBox="0 0 60 80" className="w-full h-full">
          {/* Trunk */}
          <rect x="26" y={55 - (stage - 1) * 10} width="8" height={20 + stage * 3} fill="#8B5A2B" rx="2" />
          {stage >= 2 && (
            <ellipse cx="30" cy="40" rx={18 + stage * 2} ry={16 + stage * 2} fill="#2d7a2d" />
          )}
          {stage >= 3 && (
            <ellipse cx="30" cy="30" rx={14 + stage} ry={12 + stage} fill="#3a9a3a" />
          )}
          {stage >= 4 && (
            <>
              <ellipse cx="30" cy="20" rx={10} ry={9} fill="#4db84d" />
              <circle cx="22" cy="22" r="3" fill="#f59e0b" />
              <circle cx="36" cy="18" r="2.5" fill="#ef4444" />
            </>
          )}
        </svg>
      )
    }

    if (type === "flower") {
      return (
        <svg viewBox="0 0 60 80" className="w-full h-full">
          {/* Stem */}
          <rect x="28" y="45" width="4" height={25 + stage * 3} fill="#22c55e" rx="2" />
          {stage >= 2 && (
            <>
              <ellipse cx="20" cy="50" rx="8" ry="5" fill="#22c55e" transform="rotate(-30 20 50)" />
              <ellipse cx="40" cy="55" rx="7" ry="4" fill="#22c55e" transform="rotate(25 40 55)" />
            </>
          )}
          {/* Flower head */}
          {stage >= 2 && (
            <circle cx="30" cy="32" r={8 + stage} fill="#f43f5e" />
          )}
          {stage >= 3 && (
            <>
              <circle cx="22" cy="28" r="5" fill="#fb7185" />
              <circle cx="38" cy="30" r="5" fill="#fb7185" />
              <circle cx="30" cy="22" r="5" fill="#fb7185" />
            </>
          )}
          {stage >= 4 && (
            <circle cx="30" cy="32" r="5" fill="#fde047" />
          )}
        </svg>
      )
    }

    if (type === "bush") {
      return (
        <svg viewBox="0 0 60 80" className="w-full h-full">
          <ellipse cx="30" cy="60" rx={15 + stage * 2} ry={10 + stage * 2} fill="#15803d" />
          {stage >= 2 && (
            <ellipse cx="22" cy="52" rx={12 + stage} ry={10 + stage} fill="#22c55e" />
          )}
          {stage >= 3 && (
            <ellipse cx="38" cy="50" rx={10} ry={8} fill="#4ade80" />
          )}
          {stage >= 4 && (
            <ellipse cx="30" cy="44" rx={8} ry={7} fill="#86efac" />
          )}
        </svg>
      )
    }

    // succulent
      return (
        <svg viewBox="0 0 60 80" className="w-full h-full">
          <ellipse cx="30" cy="65" rx="14" ry="6" fill="#78716c" />
          <ellipse cx="30" cy="58" rx={8 + stage} ry={6 + stage} fill="#22c55e" />
          {stage >= 2 && (
            <>
              <ellipse cx="22" cy="55" rx={6 + stage} ry={5 + stage} fill="#4ade80" transform="rotate(-20 22 55)" />
              <ellipse cx="38" cy="55" rx={6 + stage} ry={5 + stage} fill="#4ade80" transform="rotate(20 38 55)" />
            </>
          )}
          {stage >= 3 && (
            <>
              <ellipse cx="16" cy="52" rx={5 + stage} ry={4 + stage} fill="#86efac" transform="rotate(-35 16 52)" />
              <ellipse cx="44" cy="52" rx={5 + stage} ry={4 + stage} fill="#86efac" transform="rotate(35 44 52)" />
            </>
          )}
          {stage >= 4 && (
            <circle cx="30" cy="48" r="4" fill="#f43f5e" />
          )}
        </svg>
      )
  }

  return (
    <div
      className={cn("transition-transform duration-500", className)}
      style={{ transform: `scale(${scale})`, transformOrigin: "bottom center" }}
    >
      {renderPlant()}
    </div>
  )
}
