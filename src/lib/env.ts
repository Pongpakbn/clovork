import { z } from "zod"

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
})

function validateEnv(): void {
  const result = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: process.env.JWT_SECRET,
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
    // In Next.js, console.error during build is visible; fail fast
    console.error("[env] Invalid environment configuration:", (err as Error).message)
    // Don't throw during build (next build reads env vars that may not be set yet)
    if (process.env.NODE_ENV === "production") {
      throw err
    }
  }
}
