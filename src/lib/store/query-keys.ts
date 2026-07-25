// React Query key registry for the client data layer.
export const qk = {
  settings: ["settings"] as const,
  tasks: ["tasks"] as const,
  columns: ["columns"] as const,
  tags: ["tags"] as const,
  sessions: {
    all: ["sessions"] as const,
    today: ["sessions", "today"] as const,
  },
  stats: {
    all: ["stats"] as const,
    today: ["stats", "today"] as const,
    week: ["stats", "week"] as const,
    streak: ["stats", "streak"] as const,
    weekReview: ["stats", "weekReview"] as const,
    tagDistribution: ["stats", "tagDistribution"] as const,
    month: (year: number, month: number) => ["stats", "month", year, month] as const,
    year: (year: number) => ["stats", "year", year] as const,
  },
  achievements: ["achievements"] as const,
} as const
