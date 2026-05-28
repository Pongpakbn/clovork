declare module "@leenguyen/react-flip-clock-countdown" {
  import * as React from "react"

  export interface FlipClockCountdownProps {
    to: Date | number | string
    daysInHours?: boolean
    now?: () => Date | number | string
    hideOnComplete?: boolean
    containerProps?: React.HTMLAttributes<HTMLDivElement>
    onComplete?: () => void
    onTick?: (timeDelta: { days: number; hours: number; minutes: number; seconds: number }) => void
    renderMap?: [boolean, boolean, boolean, boolean]
    labels?: [string, string, string, string]
    showLabels?: boolean
    showSeparators?: boolean
    labelStyle?: React.CSSProperties
    digitBlockStyle?: React.CSSProperties
    separatorStyle?: {
      color?: string
      size?: number | string
    }
    dividerStyle?: {
      color?: string
      height?: string | number
    }
    duration?: number
    stopOnHiddenVisibility?: boolean
    spacing?: {
      clock?: number | string
      digitBlock?: number | string
    }
    renderOnServer?: boolean
    className?: string
  }

  export default function FlipClockCountdown(props: FlipClockCountdownProps): React.JSX.Element
}
