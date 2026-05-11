import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET

if (!JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("CRITICAL: JWT_SECRET environment variable is missing. Authentication will not work.")
  }
  console.warn("⚠️ [poromodo] JWT_SECRET is not set. Using an insecure dev fallback. DO NOT USE IN PRODUCTION.")
}

const DEV_SECRET = "insecure-dev-only-secret-do-not-use-in-prod"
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
