import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS } from '@/lib/format'
import type { Category, Priority, TicketStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const base = 'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap'

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className={cn(base, 'border bg-card text-secondary-foreground')}>
      <span className="sr-only">Category: </span>
      {CATEGORY_LABELS[category]}
    </span>
  )
}

const PRIORITY_STYLES: Record<Priority, string> = {
  low: 'bg-secondary text-secondary-foreground',
  medium: 'bg-accent text-accent-foreground',
  high: 'bg-warning text-warning-foreground',
  critical: 'bg-destructive text-primary-foreground',
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={cn(base, PRIORITY_STYLES[priority])}>
      <span className="sr-only">Priority: </span>
      {PRIORITY_LABELS[priority]}
      <span aria-hidden="true" className="opacity-70">
        priority
      </span>
    </span>
  )
}

const STATUS_DOT: Record<TicketStatus, string> = {
  open: 'bg-primary',
  in_progress: 'bg-chart-3',
  awaiting_response: 'bg-destructive',
  resolved: 'bg-success',
}

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={cn(base, 'bg-secondary px-2 text-secondary-foreground')}>
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', STATUS_DOT[status])} />
      <span className="sr-only">Status: </span>
      {STATUS_LABELS[status]}
    </span>
  )
}
