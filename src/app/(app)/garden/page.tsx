"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { PlantRenderer } from "@/components/garden/plant-renderer"
import { Leaf, Timer, Droplets, Flower2, ArrowRight } from "lucide-react"

const GRID_SIZE = 12

export default function GardenPage() {
  const { data: plants = [] } = trpc.garden.list.useQuery()
  const water = trpc.garden.water.useMutation()
  const plant = trpc.garden.plant.useMutation()
  const utils = trpc.useUtils()

  const handleWater = (id: string) => {
    water.mutate({ id }, {
      onSuccess: () => utils.garden.list.invalidate(),
    })
  }

  const handlePlant = () => {
    plant.mutate(undefined, {
      onSuccess: () => utils.garden.list.invalidate(),
    })
  }

  const plantMap = new Map(plants.map(p => [p.position, p]))
  const slots = Array.from({ length: GRID_SIZE }, (_, i) => plantMap.get(i) ?? null)

  return (
    <div className="space-y-4">
      {/* Stats row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Total Plants</p>
            <p className="text-xl font-bold">{plants.length}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Blooming</p>
            <p className="text-xl font-bold">{plants.filter(p => p.stage >= 4).length}</p>
          </div>
        </div>
        <button
          onClick={handlePlant}
          disabled={plant.isPending || plants.length >= GRID_SIZE}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-medium transition-colors disabled:opacity-50"
        >
          <Leaf className="h-3.5 w-3.5" />
          {plants.length >= GRID_SIZE ? "Garden Full" : "Plant Seed"}
        </button>
      </div>

      {/* How it works */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
        <div className="flex items-center gap-1.5">
          <Timer className="h-3.5 w-3.5 text-red-500 shrink-0" />
          <span>Complete pomodoro</span>
        </div>
        <ArrowRight className="h-3 w-3 shrink-0" />
        <div className="flex items-center gap-1.5">
          <Leaf className="h-3.5 w-3.5 text-green-500 shrink-0" />
          <span>Seed planted</span>
        </div>
        <ArrowRight className="h-3 w-3 shrink-0" />
        <div className="flex items-center gap-1.5">
          <Droplets className="h-3.5 w-3.5 text-blue-500 shrink-0" />
          <span>Water to grow</span>
        </div>
        <ArrowRight className="h-3 w-3 shrink-0" />
        <div className="flex items-center gap-1.5">
          <Flower2 className="h-3.5 w-3.5 text-pink-500 shrink-0" />
          <span>Bloomed</span>
        </div>
      </div>

      {/* Garden grid */}
      <div className="grid grid-cols-4 gap-3">
        {slots.map((plant, i) => (
          <div
            key={i}
            className="aspect-square rounded-xl border-2 border-dashed border-muted-foreground/20 flex flex-col items-center justify-center relative overflow-hidden bg-muted/20"
          >
            {plant ? (
              <>
                <PlantRenderer
                  type={plant.type as "tree" | "flower" | "bush" | "succulent"}
                  stage={plant.stage as 1 | 2 | 3 | 4}
                  className="w-16 h-16"
                />
                {plant.stage < 4 && (() => {
                  const today = new Date()
                  today.setHours(0, 0, 0, 0)
                  const wateredDate = new Date(plant.wateredAt)
                  wateredDate.setHours(0, 0, 0, 0)
                  const wateredToday = wateredDate.getTime() === today.getTime()
                  return wateredToday ? (
                    <span className="absolute bottom-1 text-[9px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                      Watered
                    </span>
                  ) : (
                    <button
                      onClick={() => handleWater(plant.id)}
                      disabled={water.isPending}
                      className="absolute bottom-1 right-1 text-[10px] px-1.5 py-0.5 rounded-full bg-blue-500/80 hover:bg-blue-500 text-white transition-colors"
                    >
                      Water
                    </button>
                  )
                })()}
                {plant.stage >= 4 && (
                  <span className="absolute bottom-1 text-[9px] px-1.5 py-0.5 rounded-full bg-green-500/80 text-white">
                    Blooming
                  </span>
                )}
              </>
            ) : (
              <div className="text-muted-foreground/30 text-[10px] text-center">
                empty
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Stage legend */}
      <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
        <span>Seed</span><span>→</span><span>Sprout</span><span>→</span><span>Growing</span><span>→</span><span>Blooming</span>
      </div>
    </div>
  )
}
