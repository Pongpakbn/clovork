"use client"

import { useState, useEffect, useMemo } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Slider } from "@/components/ui/slider"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { trpc } from "@/lib/trpc"
import { cn } from "@/lib/utils"

const taskFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().optional(),
  pomodorosEstimate: z.number().min(1).max(10),
  dueDate: z.string().optional().nullable(),
  recurrence: z.enum(["none", "daily", "weekly"]).default("none"),
  tagIds: z.array(z.string()).optional(),
})

type TaskFormValues = z.input<typeof taskFormSchema>

interface TaskDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (values: TaskFormValues) => Promise<void>
  initialValues?: Partial<TaskFormValues> & { tagIds?: string[]; recurrence?: "none" | "daily" | "weekly" }
  mode?: "create" | "edit"
  onDelete?: () => void
  taskId?: string | null
}

const TAG_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#22c55e", "#14b8a6",
  "#3b82f6", "#8b5cf6", "#ec4899", "#6b7280",
]

export function TaskDialog({
  open,
  onOpenChange,
  onSubmit,
  initialValues,
  mode = "create",
  onDelete,
  taskId,
}: TaskDialogProps) {
  const utils = trpc.useUtils()
  const [loading, setLoading] = useState(false)
  const [selectedTags, setSelectedTags] = useState<string[]>(initialValues?.tagIds ?? [])
  const [newTagName, setNewTagName] = useState("")
  const [showTagInput, setShowTagInput] = useState(false)
  const [recurrence, setRecurrence] = useState<"none" | "daily" | "weekly">(initialValues?.recurrence ?? "none")

  const { data: allTagsData } = trpc.tags.list.useInfiniteQuery({ limit: 200 }, { getNextPageParam: (p) => p.nextCursor })
  const allTags = useMemo(() => allTagsData?.pages.flatMap(p => p.items) ?? [], [allTagsData])
  const { data: taskTags = [] } = trpc.tags.getForTask.useQuery(
    { taskId: taskId ?? "" },
    { enabled: !!taskId && mode === "edit" }
  )

  useEffect(() => {
    if (taskTags.length > 0 && selectedTags.length === 0) {
      setSelectedTags(taskTags.map((t: { id: string }) => t.id))
    }
  }, [taskTags])

  const createTag = trpc.tags.create.useMutation({
    onSuccess: (newTag) => {
      if (newTag[0]) {
        setSelectedTags(prev => [...prev, newTag[0].id])
        utils.tags.list.invalidate()
      }
    },
  })

  const form = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: initialValues?.title ?? "",
      description: initialValues?.description ?? "",
      pomodorosEstimate: initialValues?.pomodorosEstimate ?? 1,
      dueDate: initialValues?.dueDate ?? "",
      recurrence: (initialValues?.recurrence as "none" | "daily" | "weekly") ?? "none",
    },
  })

  const handleSubmit = async (values: TaskFormValues) => {
    setLoading(true)
    try {
      await onSubmit({ ...values, tagIds: selectedTags })
      form.reset()
      setSelectedTags([])
      onOpenChange(false)
    } catch {
      toast.error("Failed to save task")
    } finally {
      setLoading(false)
    }
  }

  const handleCreateTag = () => {
    if (!newTagName.trim()) return
    const randomColor = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)]
    createTag.mutate({ name: newTagName.trim(), color: randomColor })
    setNewTagName("")
    setShowTagInput(false)
  }

  const toggleTag = (tagId: string) => {
    setSelectedTags(prev =>
      prev.includes(tagId)
        ? prev.filter(id => id !== tagId)
        : [...prev, tagId]
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "Create Task" : "Edit Task"}
          </DialogTitle>
          <DialogDescription>
            Add a new task to your board
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              placeholder="What are you working on?"
              {...form.register("title")}
            />
            {form.formState.errors.title && (
              <p className="text-xs text-destructive">
                {form.formState.errors.title.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Textarea
              id="description"
              placeholder="Add more details..."
              {...form.register("description")}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="dueDate">Due Date (optional)</Label>
            <Input
              id="dueDate"
              type="date"
              {...form.register("dueDate")}
            />
          </div>

          <div className="space-y-2">
            <Label>Repeat</Label>
            <Select value={recurrence} onValueChange={(v: "none" | "daily" | "weekly") => { setRecurrence(v); form.setValue("recurrence", v) }}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No repeat</SelectItem>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
              </SelectContent>
            </Select>
            {recurrence !== "none" && (
              <p className="text-xs text-muted-foreground">
                {recurrence === "daily" ? "Resets to first column every day" : "Resets to first column every week"}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Tags</Label>
            <div className="flex flex-wrap gap-1.5">
              {allTags.map((tag: { id: string; name: string; color: string }) => (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => toggleTag(tag.id)}
                  className={cn(
                    "px-2 py-0.5 rounded-full text-xs font-medium transition-all",
                    selectedTags.includes(tag.id)
                      ? "ring-2 ring-offset-1"
                      : "opacity-60 hover:opacity-100"
                  )}
                  style={{
                    backgroundColor: tag.color + "20",
                    color: tag.color,
                    borderColor: tag.color,
                    borderWidth: 1,
                    borderStyle: "solid",
                  }}
                >
                  {tag.name}
                </button>
              ))}
              {!showTagInput && (
                <button
                  type="button"
                  onClick={() => setShowTagInput(true)}
                  className="px-2 py-0.5 rounded-full text-xs border border-dashed border-muted-foreground/50 text-muted-foreground hover:text-foreground hover:border-foreground transition-all"
                >
                  + Add
                </button>
              )}
              {showTagInput && (
                <div className="flex gap-1">
                  <Input
                    className="h-6 text-xs w-24"
                    placeholder="Tag name"
                    value={newTagName}
                    onChange={e => setNewTagName(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && handleCreateTag()}
                    autoFocus
                  />
                  <Button size="sm" className="h-6 px-2 text-xs" onClick={handleCreateTag}>
                    Add
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Estimated Pomodoros</Label>
            <div className="flex items-center gap-4">
              <Slider
                value={[form.watch("pomodorosEstimate")]}
                onValueChange={([v]) => form.setValue("pomodorosEstimate", v)}
                min={1}
                max={10}
                step={1}
                className="flex-1"
              />
              <span className="w-8 text-center font-medium">
                {form.watch("pomodorosEstimate")}
              </span>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            {mode === "edit" && onDelete && (
              <Button
                type="button"
                variant="destructive"
                onClick={onDelete}
                className="shrink-0"
              >
                Delete
              </Button>
            )}
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading ? "Saving..." : mode === "create" ? "Create" : "Save"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
