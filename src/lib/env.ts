import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  AUTH_SECRET: z.string().min(1, "AUTH_SECRET is required"),
})

function validateEnv(): void {
  const result = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
  })

  if (!result.success) {
    const missing = result.error.issues.map(i => i.message).join(", ")
    throw new Error(`Environment variable error: ${missing}`)
  }
}

// Validate once at module load (server-side only)
if (process.env.NODE_ENV === "development" || process.env.NODE_ENV === "production") {
  try {
    validateEnv()
  } catch (err) {
    console.error("[env] Invalid environment configuration:", (err as Error).message)
    if (process.env.NODE_ENV === "production") {
      throw err
    }
  }
}
