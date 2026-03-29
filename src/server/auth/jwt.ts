import jwt from "jsonwebtoken"

const JWT_SECRET = process.env.JWT_SECRET ?? "poromodo-dev-secret-change-in-production"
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
