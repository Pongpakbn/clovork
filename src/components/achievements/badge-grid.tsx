"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { toast } from "sonner"

export function BadgeGrid() {
  const { data: badges = [] } = trpc.achievements.list.useQuery()

  const unlockedCount = badges.filter(b => b.unlocked).length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center justify-between">
          <span>Achievements</span>
          <span className="text-xs text-muted-foreground font-normal">
            {unlockedCount}/{badges.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3">
          {badges.map(badge => (
            <div
              key={badge.id}
              className={cn(
                "flex flex-col items-center gap-1 p-3 rounded-xl text-center transition-all",
                badge.unlocked
                  ? "bg-primary/5 border border-primary/20"
                  : "bg-muted/50 opacity-50"
              )}
              title={badge.unlocked ? badge.description : "???"}
            >
              <span className="text-2xl">{badge.unlocked ? badge.icon : "🔒"}</span>
              <span className="text-xs font-medium leading-tight">
                {badge.unlocked ? badge.name : "???"}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
