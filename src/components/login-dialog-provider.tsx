"use client"

import { createContext, useContext, useState, useCallback } from "react"
import { LoginDialog } from "@/components/login-dialog"

interface LoginDialogContextValue {
  openLogin: (title?: string) => void
}

const LoginDialogContext = createContext<LoginDialogContextValue>({ openLogin: () => {} })

export function useLoginDialog() {
  return useContext(LoginDialogContext)
}

export function LoginDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState("Sign In")

  const openLogin = useCallback((t?: string) => {
    setTitle(t ?? "Sign In")
    setOpen(true)
  }, [])

  return (
    <LoginDialogContext.Provider value={{ openLogin }}>
      {children}
      <LoginDialog open={open} onOpenChange={setOpen} title={title} />
    </LoginDialogContext.Provider>
  )
}
