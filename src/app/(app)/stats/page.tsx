"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BadgeGrid } from "@/components/achievements/badge-grid"
import { CalendarView } from "@/components/stats/calendar-view"
import { WeeklyReview } from "@/components/stats/weekly-review"
import { format } from "date-fns"
import { Flame, Clock, Target, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import { useAuth } from "@/components/providers"
import { GuestGate } from "@/components/guest-gate"

type Tab = "week" | "month" | "year"

export default function StatsPage() {
  const { isGuest } = useAuth()
  const [tab, setTab] = useState<Tab>("week")
  const [monthOffset, setMonthOffset] = useState(0)
  const [yearOffset, setYearOffset] = useState(0)

  const now = new Date()
  const displayMonth = new Date(now.getFullYear(), now.getMonth() - monthOffset)
  const displayYear = now.getFullYear() - yearOffset

  const { data: today } = trpc.stats.getToday.useQuery(undefined, { enabled: !isGuest })
  const { data: week = [] } = trpc.stats.getWeek.useQuery(undefined, { enabled: !isGuest })
  const { data: monthData = [] } = trpc.stats.getMonth.useQuery({
    year: displayMonth.getFullYear(),
    month: displayMonth.getMonth(),
  }, { enabled: !isGuest })
  const { data: yearData = [] } = trpc.stats.getYear.useQuery({ year: displayYear }, { placeholderData: (prev) => prev, enabled: !isGuest })
  const { data: streakData } = trpc.stats.getStreak.useQuery(undefined, { enabled: !isGuest })
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity, enabled: !isGuest })
  const { data: tagDistribution = [] } = trpc.stats.getTagDistribution.useQuery(undefined, { enabled: !isGuest })

  const weekTotal = week.reduce((acc, day) => acc + (day.totalPomodoros ?? 0), 0)
  const monthTotal = monthData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const yearTotal = yearData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const maxPomodoros = Math.max(...week.map(d => d.totalPomodoros ?? 0), 1)

  const weeklyGoal = settings?.weeklyPomodoroGoal ?? 40
  const weeklyProgress = weeklyGoal > 0 ? Math.min((weekTotal / weeklyGoal) * 100, 100) : 0
  return (
    <div className="space-y-4">
      {isGuest ? (
        <GuestGate title="Sign in to view statistics" description="Track your focus sessions and progress">
          <div className="space-y-4">
            <div className="flex items-center">
              <div className="flex gap-1 bg-muted rounded-lg p-1">
                {(["week", "month", "year"] as const).map(([t]) => (
                  <button key={t} className="px-3 py-1 rounded-md text-xs font-medium text-muted-foreground">{
                    t === "week" ? "7 Days" : t === "month" ? "Month" : "Year"
                  }</button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}><CardContent className="pt-3"><p className="text-2xl font-bold">0</p></CardContent></Card>
              ))}
            </div>
          </div>
        </GuestGate>
      ) :
      weekTotal === 0 && (today?.totalPomodoros ?? 0) === 0 && monthTotal === 0 && yearTotal === 0 ? (
        <EmptyState
          icon={<Target className="h-8 w-8 text-muted-foreground" />}
          title="No sessions yet"
          description="Complete your first Pomodoro session to see your statistics and trends here."
        />
      ) : (
      <>
      {/* Tab switcher */}
      <div className="flex items-center">
        <div className="flex gap-1 bg-muted rounded-lg p-1">
          {([["week", "7 Days"], ["month", "Month"], ["year", "Year"]] as const).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-all ${
                tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3">
        <Card className={streakData?.streak ? "border-orange-200 dark:border-orange-900" : ""}>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Flame className={streakData?.streak ? "h-3.5 w-3.5 text-orange-500 fill-orange-500" : "h-3.5 w-3.5"} />
              <span className="text-xs">Streak</span>
            </div>
            <p className="text-2xl font-bold">{streakData?.streak ?? 0} <span className="text-xs font-normal text-muted-foreground">days</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Flame className="h-3.5 w-3.5 text-orange-500" />
              <span className="text-xs">Today</span>
            </div>
            <p className="text-2xl font-bold">{today?.totalPomodoros ?? 0} <span className="text-xs font-normal text-muted-foreground">{today?.totalWorkMinutes ?? 0} min</span></p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Target className="h-3.5 w-3.5 text-blue-500" />
              <span className="text-xs">{tab === "week" ? "Week" : tab === "month" ? "Month" : "Year"}</span>
            </div>
            <p className="text-2xl font-bold">{tab === "week" ? weekTotal : tab === "month" ? monthTotal : yearTotal}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-3">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock className="h-3.5 w-3.5 text-green-500" />
              <span className="text-xs">Avg/Day</span>
            </div>
            <p className="text-2xl font-bold">{weekTotal > 0 ? (weekTotal / 7).toFixed(1) : "0"}</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly goal */}
      <Card>
        <CardContent className="pt-3 pb-3 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Weekly Goal</span>
            <span className="font-mono">{weekTotal}/{weeklyGoal}</span>
          </div>
          <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
            <div className="h-full rounded-full bg-green-500 transition-all" style={{ width: `${weeklyProgress}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* Week chart */}
      {tab === "week" && (
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-end gap-2 h-32">
              {week.map((day, i) => {
                const height = maxPomodoros > 0 ? ((day.totalPomodoros ?? 0) / maxPomodoros) * 100 : 0
                const isToday = i === week.length - 1
                return (
                  <div key={day.id} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex flex-col items-center justify-end h-24">
                      <div
                        className={`w-full max-w-10 rounded-t transition-all ${isToday ? "bg-primary" : "bg-muted-foreground/20"}`}
                        style={{ height: `${Math.max(height, 4)}%` }}
                      />
                    </div>
                    <span className={`text-[10px] ${isToday ? "font-bold" : "text-muted-foreground"}`}>
                      {format(new Date(day.date), "EEE")}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{day.totalPomodoros ?? 0}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Month view */}
      {tab === "month" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => o + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{format(displayMonth, "MMMM yyyy")}</span>
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => Math.max(0, o - 1))} disabled={monthOffset === 0}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <CalendarView year={displayMonth.getFullYear()} month={displayMonth.getMonth()} />
        </div>
      )}

      {/* Year view */}
      {tab === "year" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setYearOffset(o => o + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{displayYear}</span>
            <Button variant="ghost" size="sm" onClick={() => setYearOffset(o => Math.max(0, o - 1))} disabled={yearOffset === 0}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-4 gap-2">
                {yearData.map(m => {
                  const monthNames = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
                  const level = m.totalPomodoros === 0 ? 0 : m.totalPomodoros <= 20 ? 1 : m.totalPomodoros <= 60 ? 2 : 3
                  const colors = ["bg-muted/30", "bg-green-200 dark:bg-green-900", "bg-green-400 dark:bg-green-700", "bg-green-600 dark:bg-green-500"]
                  return (
                    <div key={m.month} className="flex flex-col items-center gap-1 p-2 rounded-lg bg-muted/20">
                      <span className="text-[10px] font-medium">{monthNames[m.month]}</span>
                      <div className={`w-full h-6 rounded ${colors[level]}`} title={`${m.totalPomodoros} pomodoros`} />
                      <span className="text-[10px] text-muted-foreground">{m.totalPomodoros}</span>
                    </div>
                  )
                })}
              </div>
              <p className="text-[10px] text-muted-foreground mt-3 text-center">{yearTotal} pomodoros in {displayYear}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tag distribution */}
      {tagDistribution.length > 0 && (
        <Card>
          <CardHeader className="pb-2 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground">Time by Tag (this week)</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 space-y-3">
            {tagDistribution.map(item => {
              const maxMinutes = Math.max(...tagDistribution.map(t => t.minutes), 1)
              const widthPct = (item.minutes / maxMinutes) * 100
              return (
                <div key={item.tagId ?? "untagged"} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span>{item.name}</span>
                    </div>
                    <span className="text-muted-foreground">{item.minutes} min</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${widthPct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
      )}

      {/* Weekly review */}
      <WeeklyReview />

      {/* Achievements */}
      <BadgeGrid />
      </>
      )}
    </div>
  )
}
