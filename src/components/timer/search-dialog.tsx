"use client"

import { useEffect, useRef, useState } from "react"
import { Link2, Plus, Search } from "lucide-react"
import { parseYouTubeUrl } from "@/lib/youtube"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useSaveYouTubeLink } from "@/components/timer/youtube-link-field"

interface Result {
  id: string
  title: string
  channel: string
  thumb: string
}

type Status = "idle" | "loading" | "done" | "not_configured" | "quota" | "rate" | "error"

const MESSAGES: Record<string, string> = {
  not_configured: "Search isn't set up yet — the site owner needs to add a YOUTUBE_API_KEY. You can still paste a link above.",
  quota: "Today's search quota is used up. Try again tomorrow, or paste a link above.",
  rate: "Too many searches in a row — wait a minute and try again.",
  error: "Search failed. Check your connection and try again.",
}

// YouTube-style search: type, press Enter, pick a result. A row plays right away and closes
// the dialog; the + button queues it and keeps the dialog open for adding several.
export function SearchDialog({
  open,
  onOpenChange,
  onPlay,
  onAdd,
  muted,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPlay: (videoId: string) => void
  onAdd: (videoId: string) => void
  muted: boolean
}) {
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<Result[]>([])
  const [status, setStatus] = useState<Status>("idle")
  const inputRef = useRef<HTMLInputElement | null>(null)
  const saveLink = useSaveYouTubeLink(muted)
  const isLink = parseYouTubeUrl(query.trim()) !== null

  useEffect(() => {
    if (open) {
      const id = requestAnimationFrame(() => inputRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [open])

  const search = async () => {
    const q = query.trim()
    // One box, two jobs: a YouTube link is saved and played, anything else is searched.
    if (isLink) {
      if (saveLink(q)) {
        setQuery("")
        onOpenChange(false)
      }
      return
    }
    if (q.length < 2) return
    setStatus("loading")
    try {
      const res = await fetch(`/api/yt-search?q=${encodeURIComponent(q)}`)
      if (res.ok) {
        const data = (await res.json()) as { items?: Result[] }
        setResults(data.items ?? [])
        setStatus("done")
        return
      }
      setResults([])
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (res.status === 503) setStatus("not_configured")
      else if (res.status === 429) setStatus(body.error === "quota" ? "quota" : "rate")
      else setStatus("error")
    } catch {
      setResults([])
      setStatus("error")
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] max-w-2xl flex-col gap-3 p-4 sm:rounded-2xl">
        <DialogTitle className="sr-only">Search YouTube</DialogTitle>
        <DialogDescription className="sr-only">Search for a song or video, then play it or add it to the queue.</DialogDescription>
        <form
          className="flex gap-2 pr-6"
          onSubmit={e => {
            e.preventDefault()
            search()
          }}
        >
          <div className="relative min-w-0 flex-1">
            {isLink ? <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /> : <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />}
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search a song, or paste a YouTube link"
              aria-label="Search YouTube or paste a link"
              className="w-full rounded-full border border-border/60 bg-transparent py-2 pl-9 pr-3 text-sm focus:border-foreground/30 focus:outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" className="rounded-full" disabled={status === "loading" || (!isLink && query.trim().length < 2)}>
            {isLink ? "Play link" : "Search"}
          </Button>
        </form>

        <div className="-mx-1 min-h-40 flex-1 overflow-y-auto px-1" aria-live="polite">
          {status === "idle" && <p className="py-10 text-center text-sm text-muted-foreground">Type a song, artist or playlist name — or paste a YouTube link and press Play link.</p>}
          {status === "loading" && <p className="py-10 text-center text-sm text-muted-foreground">Searching…</p>}
          {MESSAGES[status] && <p className="py-10 text-center text-sm text-muted-foreground">{MESSAGES[status]}</p>}
          {status === "done" && results.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">No results.</p>}
          {status === "done" && (
            <ul className="space-y-1" aria-label="Search results">
              {results.map(r => (
                <li key={r.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onPlay(r.id)
                      onOpenChange(false)
                    }}
                    title={`Play: ${r.title}`}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-foreground/10 focus-visible:bg-foreground/10 focus-visible:outline-none"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.thumb} alt="" className="aspect-video w-36 shrink-0 rounded-lg bg-muted object-cover" draggable={false} />
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-sm font-medium leading-snug">{r.title}</span>
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">{r.channel}</span>
                    </span>
                  </button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-9 w-9 shrink-0 rounded-full"
                    aria-label={`Add to queue: ${r.title}`}
                    title="Add to queue"
                    onClick={() => onAdd(r.id)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
