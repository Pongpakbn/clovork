"use client"

import { useEffect, useCallback } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X } from "lucide-react"

interface PageSheetProps {
  open: boolean
  onClose: () => void
  title: string
  side?: "bottom" | "right"
  children: React.ReactNode
}

export function PageSheet({ open, onClose, title, side = "bottom", children }: PageSheetProps) {
  // Close on Escape
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    },
    [onClose]
  )

  useEffect(() => {
    if (open) window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [open, handleKeyDown])

  const isBottom = side === "bottom"

  const variants = isBottom
    ? {
        hidden: { y: "100%" },
        visible: { y: 0 },
      }
    : {
        hidden: { x: "100%" },
        visible: { x: 0 },
      }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-black/80"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ type: "spring", damping: 30, stiffness: 400 }}
            variants={variants}
            className={
              isBottom
                ? "fixed bottom-0 left-0 right-0 z-50 max-h-[85vh] sm:max-h-[80vh] bg-background/95 backdrop-blur-xl border-t border-border rounded-t-[2.5rem] shadow-[0_-20px_50px_rgba(0,0,0,0.3)] flex flex-col will-change-transform"
                : "fixed top-0 right-0 bottom-0 z-50 w-full sm:max-w-[min(90vw,56rem)] bg-background/95 backdrop-blur-xl border-l border-border flex flex-col will-change-transform"
            }
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
              <h2 className="text-lg font-semibold">{title}</h2>
              <button
                onClick={onClose}
                className="flex items-center justify-center h-8 w-8 rounded-lg text-muted-foreground hover:bg-accent transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Drag indicator for bottom sheet */}
            {isBottom && (
              <div className="flex justify-center pt-2 -mt-1 shrink-0">
                <div className="h-1 w-8 rounded-full bg-muted-foreground/20" />
              </div>
            )}

            {/* Content */}
            <div className="flex-1 overflow-y-auto scrollbar-hide">
              {children}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
