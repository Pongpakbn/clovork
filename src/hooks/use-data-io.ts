import { useCallback } from "react"
import { useMutation } from "@tanstack/react-query"
import { toast } from "sonner"
import { backup, useImportAll } from "@/lib/store"

export function useDataIO() {
  const importAll = useImportAll()

  const exportAll = useMutation({
    mutationFn: async () => backup.exportAll(),
    onSuccess: (data) => {
      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: "application/json" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `clovork-backup-${new Date().toISOString().split("T")[0]}.json`
      a.click()
      URL.revokeObjectURL(url)
      toast.success("Backup exported")
    },
    onError: () => toast.error("Export failed"),
  })

  const importFile = useCallback((file: File) => {
    if (!file.name.endsWith(".json")) {
      toast.error("Please select a .json file")
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File is too large (max 10 MB)")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const text = reader.result as string
      try {
        const parsed = JSON.parse(text)
        if (!parsed.version || typeof parsed.version !== "number") {
          toast.error("Invalid backup file: missing version field")
          return
        }
        importAll.mutate(text, {
          onSuccess: (res) => {
            const parts: string[] = []
            if (res.imported.settings) parts.push("settings")
            if (res.imported.userName) parts.push("name")
            toast.success(parts.length ? `Restored ${parts.join(" and ")}` : "Nothing to restore")
          },
          onError: (err) => toast.error(err.message ?? "Import failed", { duration: 8000 }),
        })
      } catch {
        toast.error("File is not valid JSON. Make sure you selected a Clovork backup file.")
      }
    }
    reader.onerror = () => toast.error("Failed to read file")
    reader.readAsText(file)
  }, [importAll])

  return { exportAll, importAll, importFile }
}
