"use client"

import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"

interface Props {
  children: ReactNode
  fallback?: ReactNode
  /** Change auto-resets the fallback (see SectionErrorBoundary.resetKeys). */
  resetKeys?: unknown[]
}

interface State {
  hasError: boolean
  error?: Error
  prevResetKeys?: unknown[]
}

function sameKeys(a: unknown[] | undefined, b: unknown[] | undefined): boolean {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  return a.every((v, i) => Object.is(v, b[i]))
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  static getDerivedStateFromProps(props: Props, state: State): State | null {
    if (sameKeys(state.prevResetKeys, props.resetKeys)) return null
    // Keys changed: sync the snapshot, clearing a shown fallback (its data
    // just changed, so a retry is no longer a guaranteed loop).
    return { hasError: false, prevResetKeys: props.resetKeys }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ErrorBoundary]", error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="flex flex-col items-center justify-center min-h-50 gap-4 p-8 text-center">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-destructive">Something went wrong</h2>
            <p className="text-sm text-muted-foreground">
              {this.state.error?.message ?? "An unexpected error occurred."}
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => this.setState({ hasError: false, error: undefined, prevResetKeys: this.props.resetKeys })}
          >
            Try again
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}
