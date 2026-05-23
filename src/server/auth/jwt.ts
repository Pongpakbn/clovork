import jwt from "jsonwebtoken"

if (!process.env.JWT_SECRET) {
  throw new Error("CRITICAL: JWT_SECRET environment variable is missing. Set it in .env.local before starting the app.")
}

const JWT_SECRET: string = process.env.JWT_SECRET
const JWT_EXPIRES = "7d"

export function signToken(userId: string) {
  return jwt.sign({ userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES })
}

export function verifyToken(token: string) {
  try {
    return jwt.verify(token, JWT_SECRET) as { userId: string }
  } catch {
    return null
  }
}
