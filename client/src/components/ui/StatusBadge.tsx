import type { ReactNode } from 'react'
import { cn } from '../../utils/cn'

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral'

const TONE_CLASSES: Record<BadgeTone, string> = {
  success:
    'border-transparent bg-sage-bg text-sage-ink',
  info: 'border-line bg-subtle text-heading',
  warning:
    'border-transparent bg-sand-bg text-sand-ink',
  danger:
    'border-transparent bg-clay-bg text-clay-ink',
  neutral:
    'border-line bg-subtle text-muted',
}

interface StatusBadgeProps {
  children: ReactNode
  tone?: BadgeTone
  className?: string
}

export function StatusBadge({
  children,
  tone = 'neutral',
  className,
}: StatusBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
