"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SettingsGroup } from "@/components/settings/settings-group"
import { clearAllClovorkData } from "@/lib/store/storage"
import { Trash2 } from "lucide-react"

/**
 * The "what does this app keep on me" corner — as much a statement of the
 * app's local-only philosophy as a utility. Clearing is a two-step flow:
 * nothing destructive fires from a single mis-click inside a settings drawer.
 */
export function DataSection() {
  const [confirming, setConfirming] = useState(false)

  return (
    <SettingsGroup title="Data">
      <p className="text-xs leading-relaxed text-muted-foreground">
        Everything Clovork keeps (settings, custom backgrounds, the daily session count) is stored only in this browser. Clovork has no account or server database. Ambient audio (YouTube, lofi streams) and linked background images are loaded from their own services, which can see those requests.
      </p>
      {/* CC BY 3.0 requires this credit for the fireplace loop — see
          public/sounds/README.md before removing it. */}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Sound credits: fireplace by{" "}
        <a className="underline hover:text-foreground" href="https://freesound.org/people/Glaneur%20de%20sons/sounds/29727/" target="_blank" rel="noopener noreferrer">Glaneur de sons</a>{" "}
        (<a className="underline hover:text-foreground" href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener noreferrer">CC BY 3.0</a>, trimmed and level-adjusted); cafe (CC0, Wikimedia Commons) and rain (CC0, OpenGameArt).
      </p>
      <Button variant="destructive" size="sm" className="gap-1.5 w-fit" onClick={() => setConfirming(true)}>
        <Trash2 className="h-3.5 w-3.5" />
        Clear all data
      </Button>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Clear all data?</DialogTitle>
            <DialogDescription>
              This wipes every setting, custom background, and the session count stored in this browser, then restarts the app. It can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                clearAllClovorkData()
                window.location.reload()
              }}
            >
              Clear everything
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </SettingsGroup>
  )
}
