"use client"

import { Component, type ReactNode } from "react"

interface Props {
  children: ReactNode
  name: string
  /**
   * Values whose change auto-resets a shown fallback (react-error-boundary's
   * resetKeys pattern). Without one, a deterministic crash loops forever on
   * Retry — the underlying data changing (e.g. corrupt settings being
   * cleared) is what should clear the error, not a blind re-render.
   */
  resetKeys?: unknown[]
}

interface State {
  hasError: boolean
  prevResetKeys?: unknown[]
}

function sameKeys(a: unknown[] | undefined, b: unknown[] | undefined): boolean {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  return a.every((v, i) => Object.is(v, b[i]))
}

export class SectionErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  // Only returns a new state when resetKeys actually changed — returning a
  // fresh object unconditionally here would re-render forever.
  static getDerivedStateFromProps(props: Props, state: State): State | null {
    if (sameKeys(state.prevResetKeys, props.resetKeys)) return null
    // Keys changed: sync the snapshot, clearing a shown fallback (its data
    // just changed, so a retry is no longer a guaranteed loop).
    return { hasError: false, prevResetKeys: props.resetKeys }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.name}]`, error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center gap-4 p-8 text-center min-h-50">
          <p className="text-muted-foreground">Something went wrong in {this.props.name}.</p>
          <button
            className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => this.setState({ hasError: false, prevResetKeys: this.props.resetKeys })}
          >
            Retry
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
