export function computeStreak(sessionDates: Set<string>): { streak: number; hasSessionsToday: boolean } {
  const today = new Date().toISOString().split("T")[0]
  const hasSessionsToday = sessionDates.has(today)

  let streak = 0
  const currentDate = new Date()

  if (hasSessionsToday) {
    streak = 1
    currentDate.setDate(currentDate.getDate() - 1)
  } else {
    currentDate.setDate(currentDate.getDate() - 1)
  }

  // Loop only until we hit a day without sessions (max 60 iterations as per current data fetch)
  for (let i = 0; i < 60; i++) {
    const dateStr = currentDate.toISOString().split("T")[0]
    if (sessionDates.has(dateStr)) {
      streak++
      currentDate.setDate(currentDate.getDate() - 1)
    } else {
      break
    }
  }

  return { streak, hasSessionsToday }
}
