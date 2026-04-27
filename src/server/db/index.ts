import { drizzle } from "drizzle-orm/libsql"
import { createClient } from "@libsql/client"
import * as schema from "./schema"

if (!process.env.DATABASE_URL && process.env.NODE_ENV === "production") {
  throw new Error("DATABASE_URL environment variable is required in production")
}

const client = createClient({
  url: process.env.DATABASE_URL ?? "file:local.db",
})

export const db = drizzle(client, { schema })
