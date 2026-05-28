"use client"

import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import { Trophy } from "lucide-react"
import { format } from "date-fns"

export function BadgeGrid() {
  const { data: badges = [] } = trpc.achievements.list.useQuery()

  const unlockedCount = badges.filter((b) => b.unlocked).length

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            Achievements
          </span>
          <span className="text-xs text-muted-foreground font-normal">
            {unlockedCount}/{badges.length}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Progress bar */}
        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden mb-4">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-700"
            style={{
              width: `${badges.length > 0 ? (unlockedCount / badges.length) * 100 : 0}%`,
            }}
          />
        </div>

        {/* Badge grid */}
        <div className="grid grid-cols-3 gap-3">
          {badges.map((badge, i) => (
            <motion.div
              key={badge.id}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.04, duration: 0.3 }}
              className={cn(
                "flex flex-col items-center gap-1.5 p-3 rounded-xl text-center transition-all relative overflow-hidden group",
                badge.unlocked
                  ? "bg-amber-500/5 border border-amber-500/20 hover:border-amber-500/40"
                  : "bg-muted/30 border border-transparent"
              )}
            >
              {/* Glow effect for unlocked */}
              {badge.unlocked && (
                <div className="absolute inset-0 bg-linear-to-b from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
              )}

              <span
                className={cn(
                  "text-2xl relative z-10 transition-transform group-hover:scale-110",
                  !badge.unlocked && "grayscale opacity-40"
                )}
              >
                {badge.unlocked ? badge.icon : "🔒"}
              </span>
              <span
                className={cn(
                  "text-[11px] font-medium leading-tight relative z-10",
                  badge.unlocked ? "text-foreground" : "text-muted-foreground/70"
                )}
              >
                {badge.unlocked ? badge.name : "???"}
              </span>
              {badge.unlocked && badge.unlockedAt && (
                <span className="text-[9px] text-muted-foreground relative z-10">
                  {format(new Date(badge.unlockedAt), "MMM d")}
                </span>
              )}
              {!badge.unlocked && (
                <span className="text-[9px] text-muted-foreground/60 relative z-10 leading-tight">
                  {badge.description}
                </span>
              )}
            </motion.div>
          ))}
        </div>

        {unlockedCount === 0 && badges.length > 0 && (
          <EmptyState
            icon={<Trophy className="h-6 w-6 text-muted-foreground" />}
            title="No badges yet"
            description="Complete your first Pomodoro to earn your first badge!"
          />
        )}

        {unlockedCount === badges.length && badges.length > 0 && (
          <div className="mt-4 text-center">
            <p className="text-xs text-amber-500 font-medium">
              All achievements unlocked! You&apos;re a productivity master.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
