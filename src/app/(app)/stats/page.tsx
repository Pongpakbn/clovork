"use client"

import { useState } from "react"
import { trpc } from "@/lib/trpc"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { BadgeGrid } from "@/components/achievements/badge-grid"
import { CalendarView } from "@/components/stats/calendar-view"
import { WeeklyReview } from "@/components/stats/weekly-review"
import { format } from "date-fns"
import { Flame, Clock, Target, Trophy, Download, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

type Tab = "week" | "month" | "year"

export default function StatsPage() {
  const [tab, setTab] = useState<Tab>("week")
  const [monthOffset, setMonthOffset] = useState(0)
  const [yearOffset, setYearOffset] = useState(0)

  const now = new Date()
  const displayMonth = new Date(now.getFullYear(), now.getMonth() - monthOffset)
  const displayYear = now.getFullYear() - yearOffset

  const { data: today } = trpc.stats.getToday.useQuery()
  const { data: week = [] } = trpc.stats.getWeek.useQuery()
  const { data: monthData = [] } = trpc.stats.getMonth.useQuery({
    year: displayMonth.getFullYear(),
    month: displayMonth.getMonth(),
  })
  const { data: yearData = [] } = trpc.stats.getYear.useQuery({ year: displayYear })
  const { data: streakData } = trpc.stats.getStreak.useQuery()
  const { data: settings } = trpc.settings.get.useQuery(undefined, { staleTime: Infinity })

  const exportCSV = trpc.sessions.exportCSV.useMutation({
    onSuccess: ({ csv }) => {
      const blob = new Blob([csv], { type: "text/csv" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `poromodo-sessions-${format(new Date(), "yyyy-MM-dd")}.csv`
      a.click()
      URL.revokeObjectURL(url)
      toast.success("CSV exported")
    },
    onError: () => toast.error("Export failed"),
  })

  const weekTotal = week.reduce((acc, day) => acc + (day.totalPomodoros ?? 0), 0)
  const weekMinutes = week.reduce((acc, day) => acc + (day.totalWorkMinutes ?? 0), 0)
  const monthTotal = monthData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const yearTotal = yearData.reduce((acc, d) => acc + (d.totalPomodoros ?? 0), 0)
  const maxPomodoros = Math.max(...week.map(d => d.totalPomodoros ?? 0), 1)
  const maxMonth = Math.max(...monthData.map(d => d.totalPomodoros ?? 0), 1)
  const dayLabels = week.map(d => format(new Date(d.date), "EEE"))

  const monthlyPomodoroByDay = new Map(monthData.map(d => [d.date, d.totalPomodoros ?? 0]))

  // Weekly goal
  const weeklyGoal = settings?.weeklyPomodoroGoal ?? 40
  const weeklyProgress = weeklyGoal > 0 ? Math.min((weekTotal / weeklyGoal) * 100, 100) : 0

  // Monthly forecast
  const daysInMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate()
  const todayDayOfMonth = new Date().getDate()
  const daysPassed = Math.max(todayDayOfMonth, 1)
  const paceRate = daysPassed > 0 ? monthTotal / daysPassed : 0
  const monthlyForecast = Math.round(paceRate * daysInMonth)
  const dailyGoal = settings?.dailyPomodoroGoal ?? 8
  const daysLeft = daysInMonth - todayDayOfMonth
  const onTrackForMonthly = monthTotal >= (todayDayOfMonth * dailyGoal)

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Statistics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track your productivity over time
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2"
          onClick={() => exportCSV.mutate()}
          disabled={exportCSV.isPending}
        >
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 bg-muted rounded-xl p-1 w-fit">
        {([["week", "Last 7 Days"], ["month", "Month"], ["year", "Year"]] as const).map(([t, label]) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-1.5 rounded-lg text-sm font-medium transition-all ${
              tab === t ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Weekly Review */}
      <WeeklyReview />

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className={streakData?.streak ? "border-orange-200 dark:border-orange-900" : ""}>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Flame className={streakData?.streak ? "h-4 w-4 text-orange-500 fill-orange-500" : "h-4 w-4 text-muted-foreground"} />
              <span className="text-xs font-medium">Current Streak</span>
            </div>
            <p className="text-3xl font-bold">{streakData?.streak ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {streakData?.streak === 1 ? "day" : "days"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Flame className="h-4 w-4 text-orange-500" />
              <span className="text-xs font-medium">Today</span>
            </div>
            <p className="text-3xl font-bold">{today?.totalPomodoros ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {(today?.totalWorkMinutes ?? 0) > 0
                ? `${today?.totalWorkMinutes} min focused`
                : "No sessions yet"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Target className="h-4 w-4 text-blue-500" />
              <span className="text-xs font-medium">{tab === "week" ? "This Week" : tab === "month" ? "This Month" : "This Year"}</span>
            </div>
            <p className="text-3xl font-bold">
              {tab === "week" ? weekTotal : tab === "month" ? monthTotal : yearTotal}
            </p>
            <p className="text-xs text-muted-foreground">sessions</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground mb-2">
              <Clock className="h-4 w-4 text-green-500" />
              <span className="text-xs font-medium">Avg / Day</span>
            </div>
            <p className="text-3xl font-bold">
              {weekTotal > 0 ? (weekTotal / 7).toFixed(1) : "0"}
            </p>
            <p className="text-xs text-muted-foreground">sessions / day</p>
          </CardContent>
        </Card>
      </div>

      {/* Weekly Goal Progress */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">Weekly Goal</CardTitle>
            <span className="text-xs font-mono text-muted-foreground">
              {weekTotal} / {weeklyGoal}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
            <div
              className="h-full rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${weeklyProgress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{Math.round(weeklyProgress)}% complete</span>
            <span>{Math.max(0, weeklyGoal - weekTotal)} pomodoros left to reach goal</span>
          </div>
        </CardContent>
      </Card>

      {/* Month forecast */}
      {tab !== "year" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Monthly Pace</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">This month so far</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold">{monthTotal}</span>
                  <span className="text-sm text-muted-foreground">pomodoros</span>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Pace forecast</p>
                <div className="flex items-baseline gap-1">
                  <span className={`text-2xl font-bold ${monthlyForecast >= dailyGoal * daysInMonth ? "text-green-500" : "text-muted-foreground"}`}>
                    ~{monthlyForecast}
                  </span>
                  <span className="text-sm text-muted-foreground">est. monthly</span>
                </div>
              </div>
              <div className="flex-1">
                <p className="text-xs text-muted-foreground mb-1">Status</p>
                <div className={`flex items-center gap-1 ${onTrackForMonthly ? "text-green-500" : "text-yellow-500"}`}>
                  <span className="text-2xl font-bold">{onTrackForMonthly ? "On track" : "Behind"}</span>
                </div>
                <p className="text-xs text-muted-foreground">{daysLeft} days remaining</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Week Chart */}
      {tab === "week" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Last 7 Days</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2 h-48">
              {week.map((day, i) => {
                const height = maxPomodoros > 0
                  ? ((day.totalPomodoros ?? 0) / maxPomodoros) * 100
                  : 0
                const isToday = i === week.length - 1

                return (
                  <div key={day.id} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex flex-col items-center justify-end h-36">
                      <div
                        className={`w-full max-w-12 rounded-t-md transition-all ${
                          isToday ? "bg-primary" : "bg-muted-foreground/20"
                        }`}
                        style={{ height: `${Math.max(height, 4)}%` }}
                      />
                    </div>
                    <span className={`text-xs ${isToday ? "font-bold" : "text-muted-foreground"}`}>
                      {dayLabels[i]}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {day.totalPomodoros ?? 0}
                    </span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Month View */}
      {tab === "month" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => o + 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium">{format(displayMonth, "MMMM yyyy")}</span>
            <Button variant="ghost" size="sm" onClick={() => setMonthOffset(o => Math.max(0, o - 1))} disabled={monthOffset === 0}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Card>
            <CardContent className="p-6">
              <div className="grid grid-cols-7 gap-1 text-center">
                {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map(d => (
                  <div key={d} className="text-xs text-muted-foreground font-medium py-1">{d}</div>
                ))}
                {Array.from({ length: new Date(displayMonth.getFullYear(), displayMonth.getMonth(), 1).getDay() }).map((_, i) => (
                  <div key={`e-${i}`} />
                ))}
                {monthData.map(day => {
                  const count = day.totalPomodoros ?? 0
                  const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : 3
                  const colors = ["bg-muted/30", "bg-green-200 dark:bg-green-900", "bg-green-400 dark:bg-green-700", "bg-green-600 dark:bg-green-500"]
                  const dayNum = parseInt(day.date.split("-")[2])
                  const isToday = day.date === format(now, "yyyy-MM-dd")

                  return (
                    <div key={day.date} className="flex flex-col items-center gap-0.5 py-1">
                      <span className={`text-xs ${isToday ? "font-bold" : "text-muted-foreground"}`}>{dayNum}</span>
                      <div className={`w-5 h-5 rounded-sm ${colors[level]} ${isToday ? "ring-2 ring-primary" : ""}`} title={`${count} pomodoros`} />
                    </div>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground mt-3 text-center">{monthTotal} pomodoros this month</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Year View */}
      {tab === "year" && (
        <div className="space-y-4">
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
            <CardContent className="p-6">
              <div className="grid grid-cols-4 gap-3">
                {yearData.map(m => {
                  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
                  const level = m.totalPomodoros === 0 ? 0 : m.totalPomodoros <= 20 ? 1 : m.totalPomodoros <= 60 ? 2 : 3
                  const colors = ["bg-muted/30", "bg-green-200 dark:bg-green-900", "bg-green-400 dark:bg-green-700", "bg-green-600 dark:bg-green-500"]
                  return (
                    <div key={m.month} className="flex flex-col items-center gap-1 p-3 rounded-xl bg-muted/20">
                      <span className="text-xs font-medium">{monthNames[m.month]}</span>
                      <div className={`w-full h-8 rounded-md ${colors[level]}`} title={`${m.totalPomodoros} pomodoros`} />
                      <span className="text-xs text-muted-foreground">{m.totalPomodoros}</span>
                    </div>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground mt-4 text-center">{yearTotal} pomodoros in {displayYear}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Daily breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Daily Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {week.slice().reverse().map(day => (
              <div
                key={day.id}
                className="flex items-center justify-between py-2 border-b last:border-0"
              >
                <div>
                  <p className="font-medium text-sm">
                    {format(new Date(day.date), "EEEE, MMM d")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {(day.totalWorkMinutes ?? 0) > 0
                      ? `${day.totalWorkMinutes} minutes of focused work`
                      : "No sessions"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold">{day.totalPomodoros ?? 0}</span>
                  <p className="text-xs text-muted-foreground">sessions</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Achievements */}
      <BadgeGrid />
    </div>
  )
}
