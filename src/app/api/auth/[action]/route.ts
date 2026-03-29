import { NextRequest, NextResponse } from "next/server"
import { db } from "@/server/db"
import { users } from "@/server/db/schema"
import { eq } from "drizzle-orm"
import { signToken } from "@/server/auth/jwt"
import { hashPassword, verifyPassword } from "@/server/auth/password"
import { nanoid } from "nanoid"

const COOKIE_OPTIONS = "Path=/; HttpOnly; SameSite=Lax; Max-Age=604800"

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> }
) {
  try {
    const { action } = await params

    if (action === "logout") {
      const response = NextResponse.json({ ok: true })
      response.cookies.set("token", "", { maxAge: 0, path: "/" })
      return response
    }

    const contentType = req.headers.get("content-type") ?? ""
    if (!contentType.includes("application/json")) {
      return NextResponse.json({ error: "Invalid content type" }, { status: 400 })
    }
    const body = await req.json()

    if (action === "register") {
      const { name, username, password } = body

      if (!name || !username || !password) {
        return NextResponse.json({ error: "Missing fields" }, { status: 400 })
      }

      const existing = await db.select().from(users).where(eq(users.email, username)).get()
      if (existing) {
        return NextResponse.json({ error: "Username already taken" }, { status: 400 })
      }

      const userId = nanoid()
      const hashed = await hashPassword(password)

      await db.insert(users).values({
        id: userId,
        email: username,
        password: hashed,
        name,
        createdAt: new Date(),
      })

      const token = signToken(userId)

      const response = NextResponse.json({
        user: { id: userId, username, name },
      })

      response.cookies.set("token", token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 604800,
        path: "/",
      })

      return response
    }

    if (action === "login") {
      const { username, password } = body

      if (!username || !password) {
        return NextResponse.json({ error: "Missing fields" }, { status: 400 })
      }

      const user = await db.select().from(users).where(eq(users.email, username)).get()

      if (!user) {
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
      }

      const valid = await verifyPassword(password, user.password)
      if (!valid) {
        return NextResponse.json({ error: "Invalid email or password" }, { status: 401 })
      }

      const token = signToken(user.id)

      const response = NextResponse.json({
        user: { id: user.id, username: user.email, name: user.name },
      })

      response.cookies.set("token", token, {
        httpOnly: true,
        sameSite: "lax",
        maxAge: 604800,
        path: "/",
      })

      return response
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 })
  } catch (err) {
    console.error(err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
