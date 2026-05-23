import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { verifyToken } from "@/server/auth/jwt"

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/webm",
])

const EXT_MAP: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
}

// Magic bytes signatures for content validation
const MAGIC_BYTES: Record<string, number[]> = {
  "image/jpeg": [0xFF, 0xD8, 0xFF],
  "image/png":  [0x89, 0x50, 0x4E, 0x47],
  "image/gif":  [0x47, 0x49, 0x46],
  "image/webp": [0x52, 0x49, 0x46, 0x46], // RIFF container
  "video/mp4":  [0x66, 0x74, 0x79, 0x70], // ftyp (starts at offset 4)
  "video/webm": [0x1A, 0x45, 0xDF, 0xA3], // EBML header
}

const MAX_SIZE = 50 * 1024 * 1024 // 50MB

function sanitizeUserId(userId: string): string {
  return userId.replace(/[^a-zA-Z0-9_-]/g, "")
}

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  const signature = MAGIC_BYTES[mimeType]
  if (!signature) return false
  // MP4 ftyp starts at byte 4
  const offset = mimeType === "video/mp4" ? 4 : 0
  return signature.every((byte, i) => buffer[offset + i] === byte)
}

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization")
  const token = authHeader?.replace("Bearer ", "") ?? req.cookies.get("auth_token")?.value
  const payload = token ? verifyToken(token) : null
  if (!payload) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const safeUserId = sanitizeUserId(payload.userId)
  if (!safeUserId) {
    return NextResponse.json({ error: "Invalid user" }, { status: 400 })
  }

  const formData = await req.formData()
  const file = formData.get("file")

  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 })
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 })
  }

  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File too large (max 50MB)" }, { status: 400 })
  }

  const bytes = await file.arrayBuffer()
  const buffer = Buffer.from(bytes)

  if (!validateMagicBytes(buffer, file.type)) {
    return NextResponse.json({ error: "File content does not match declared type" }, { status: 400 })
  }

  const ext = EXT_MAP[file.type] ?? ".bin"
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`
  const uploadDir = path.join(process.cwd(), "public", "uploads", safeUserId)
  const filepath = path.join(uploadDir, filename)

  // Verify resolved path stays within uploads directory
  const resolvedPath = path.resolve(filepath)
  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads")
  if (!resolvedPath.startsWith(uploadsRoot + path.sep)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 })
  }

  await mkdir(uploadDir, { recursive: true })
  await writeFile(filepath, buffer)

  return NextResponse.json({ url: `/uploads/${safeUserId}/${filename}` })
}
