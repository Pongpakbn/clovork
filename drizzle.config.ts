import { config } from "dotenv"
import { resolve } from "path"
import { defineConfig } from "drizzle-kit"

// Next.js uses .env.local; drizzle-kit needs it loaded explicitly
config({ path: resolve(process.cwd(), ".env.local") })

export default defineConfig({
  schema: "./src/server/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
})
