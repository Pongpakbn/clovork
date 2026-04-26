"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent } from "@/components/ui/card"
import { PlantRenderer } from "@/components/garden/plant-renderer"
import { Leaf } from "lucide-react"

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
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Garden</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Plant a new seed every time you complete a pomodoro
          </p>
        </div>
        <button
          onClick={handlePlant}
          disabled={plant.isPending}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-sm font-medium transition-colors disabled:opacity-50"
        >
          <Leaf className="h-4 w-4" />
          Plant Seed
        </button>
      </div>

      {/* Garden grid */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-4 gap-4">
            {slots.map((plant, i) => (
              <div
                key={i}
                className="aspect-square rounded-2xl border-2 border-dashed border-muted-foreground/20 flex flex-col items-center justify-center relative overflow-hidden bg-muted/20"
              >
                {plant ? (
                  <>
                    <PlantRenderer
                      type={plant.type as "tree" | "flower" | "bush" | "succulent"}
                      stage={plant.stage as 1 | 2 | 3 | 4}
                      className="w-20 h-20"
                    />
                    {plant.stage < 4 && (
                      <button
                        onClick={() => handleWater(plant.id)}
                        disabled={water.isPending}
                        className="absolute bottom-1 right-1 text-xs px-2 py-0.5 rounded-full bg-blue-500/80 hover:bg-blue-500 text-white transition-colors"
                      >
                        Water
                      </button>
                    )}
                    {plant.stage >= 4 && (
                      <span className="absolute bottom-1 text-[10px] px-2 py-0.5 rounded-full bg-green-500/80 text-white">
                        Blooming
                      </span>
                    )}
                  </>
                ) : (
                  <div className="text-muted-foreground/30 text-xs text-center">
                    empty
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 mt-4 pt-4 border-t text-xs text-muted-foreground">
            <span>Stage 1: Seed</span>
            <span>→</span>
            <span>Stage 2: Sprout</span>
            <span>→</span>
            <span>Stage 3: Growing</span>
            <span>→</span>
            <span>Stage 4: Blooming</span>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Total Plants</p>
            <p className="text-3xl font-bold">{plants.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">Blooming</p>
            <p className="text-3xl font-bold">{plants.filter(p => p.stage >= 4).length}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
