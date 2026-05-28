"use client"

import { useRef } from "react"
import { Button } from "@/components/ui/button"
import { Download, Upload } from "lucide-react"
import { useDataIO } from "@/hooks/use-data-io"

export function DataSection() {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const io = useDataIO()

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-center justify-between py-1">
        <div>
          <p className="text-[13px] font-medium">Export Backup</p>
          <p className="text-xs text-muted-foreground/60 mt-0.5">Download all your data as JSON</p>
        </div>
        <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5" onClick={() => io.exportAll.mutate()} disabled={io.exportAll.isPending}>
          <Download className="h-3.5 w-3.5" />
          {io.exportAll.isPending ? "Exporting..." : "Export"}
        </Button>
      </div>

      <div className="h-px bg-border/50" />

      <div className="flex items-center justify-between py-1">
        <div>
          <p className="text-[13px] font-medium">Restore Backup</p>
          <p className="text-xs text-muted-foreground/60 mt-0.5">Import from a previously exported file</p>
        </div>
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (!file) return
              io.importFile(file)
              e.target.value = ""
            }}
          />
          <Button variant="outline" size="sm" className="text-xs h-8 gap-1.5" onClick={() => fileInputRef.current?.click()} disabled={io.importAll.isPending}>
            <Upload className="h-3.5 w-3.5" />
            {io.importAll.isPending ? "Restoring..." : "Restore"}
          </Button>
        </>
      </div>
    </div>
  )
}
