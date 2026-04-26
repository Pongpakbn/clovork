import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET environment variable is required in production")
  }
  console.warn("[poromodo] JWT_SECRET not set — using insecure dev fallback. Set JWT_SECRET in production!")
}

const DEV_SECRET = "poromodo-dev-secret-change-in-production"
const effectiveSecret = JWT_SECRET ?? DEV_SECRET
const JWT_EXPIRES = "7d"

export function signToken(userId: string) {
  return jwt.sign({ userId }, effectiveSecret, { expiresIn: JWT_EXPIRES })
}

export function verifyToken(token: string) {
  try {
    return jwt.verify(token, effectiveSecret) as { userId: string }
  } catch {
    return null
  }
}
