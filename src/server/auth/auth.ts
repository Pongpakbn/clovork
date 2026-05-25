import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { eq } from "drizzle-orm"
import { db } from "@/server/db"
import { users } from "@/server/db/schema"
import { verifyPassword } from "@/server/auth/password"
import { rateLimit } from "@/lib/rate-limit"
import { normalizeEmail } from "@/lib/normalize-email"

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials, request) => {
        const ip = request?.headers?.get("x-forwarded-for")?.split(",")[0]?.trim()
          ?? request?.headers?.get("cf-connecting-ip")
          ?? "unknown"

        if (rateLimit(ip, 5, 60_000)) {
          throw new Error("Too many login attempts. Please wait a moment.")
        }

        const email = normalizeEmail(credentials.email as string)
        const password = credentials.password as string
        if (!email || !password) return null

        try {
          const [user] = await db.select().from(users)
            .where(eq(users.email, email))
            .limit(1)

          if (!user) {
            console.warn(`[auth] Login failed: no user found for email "${email}"`)
            return null
          }

          const valid = await verifyPassword(password, user.password)
          if (!valid) {
            console.warn(`[auth] Login failed: wrong password for user ${user.id}`)
            return null
          }

          return { id: user.id, email: user.email, name: user.name }
        } catch (err) {
          console.error("[auth] Login error:", err)
          return null
        }
      },
    }),
  ],
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60, // 7 days
  },
  callbacks: {
    jwt: async ({ token, user }) => {
      if (user) token.id = user.id
      return token
    },
    session: async ({ session, token }) => {
      if (token?.id) session.user.id = token.id as string
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
})
