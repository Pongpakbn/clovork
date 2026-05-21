"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { trpc } from "@/lib/trpc"
import { getGuestSessions, clearGuestData, getGuestSoundSettings } from "@/lib/guest-storage"
import { toast } from "sonner"

function setAuthCookie(token: string) {
  localStorage.setItem("auth_token", token)
  document.cookie = `auth_token=${token}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Strict`
}

export default function LoginPage() {
  const router = useRouter()
  const utils = trpc.useUtils()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")

  const login = trpc.auth.login.useMutation({
    onSuccess: async (data) => {
      setAuthCookie(data.token)
      utils.auth.me.setData(undefined, data.user)
      try {
        await fetch("/api/auth/cookie", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: data.token }),
          credentials: "include",
        })
      } catch {}

      // Migrate guest sessions
      const guestSessions = getGuestSessions()
      if (guestSessions.length > 0) {
        try {
          await fetch("/api/trpc/data.importAll", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({
              0: { json: JSON.stringify({ version: 1, tasks: [], sessions: guestSessions }) }
            }),
          })
          clearGuestData()
          toast.success(`${guestSessions.length} guest session${guestSessions.length > 1 ? "s" : ""} imported!`)
        } catch {}
      }

      // Migrate guest sound settings
      const guestSounds = getGuestSoundSettings()
      if (guestSounds) {
        try {
          await fetch("/api/trpc/settings.update", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${data.token}`,
            },
            body: JSON.stringify({ 0: { json: guestSounds } }),
          })
        } catch {}
      }

      router.push("/timer")
    },
    onError: (err) => {
      setError(err.message)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    login.mutate({ email, password })
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-b from-background to-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Welcome back</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">
            Sign in to your Poromodo account
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>

            <Button type="submit" className="w-full" disabled={login.isPending}>
              {login.isPending ? "Signing in..." : "Sign In"}
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="text-primary hover:underline">
                Create one
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
