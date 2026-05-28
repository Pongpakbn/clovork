"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { trpc } from "@/lib/trpc"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { getGuestSessions, clearGuestData, getGuestSoundSettings } from "@/lib/guest-storage"
import { toast } from "sonner"
import Link from "next/link"

interface LoginDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
}

export function LoginDialog({ open, onOpenChange, title = "Sign In" }: LoginDialogProps) {
  const utils = trpc.useUtils()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const result = await signIn("credentials", { email, password, redirect: false })
      if (result?.error) {
        setError("Invalid email or password")
        return
      }

      await utils.auth.me.invalidate()

      const guestSessions = getGuestSessions()
      if (guestSessions.length > 0) {
        try {
          await fetch("/api/trpc/data.importAll", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ 0: { json: JSON.stringify({ version: 1, tasks: [], sessions: guestSessions }) } }),
          })
          clearGuestData()
          toast.success(`${guestSessions.length} guest session${guestSessions.length > 1 ? "s" : ""} imported!`)
        } catch {}
      }

      const guestSounds = getGuestSoundSettings()
      if (guestSounds) {
        try {
          await fetch("/api/trpc/settings.update", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ 0: { json: guestSounds } }),
          })
        } catch {}
      }

      onOpenChange(false)
    } catch {
      setError("Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-center">{title}</DialogTitle>
          <DialogDescription className="sr-only">Sign in to your account</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
          )}
          <div className="space-y-2">
            <Label htmlFor="login-email">Email</Label>
            <Input id="login-email" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="login-password">Password</Label>
            <Input id="login-password" type="password" placeholder="••••••••" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link href="/register" onClick={() => onOpenChange(false)} className="text-primary hover:underline">Create one</Link>
          </p>
        </form>
      </DialogContent>
    </Dialog>
  )
}
