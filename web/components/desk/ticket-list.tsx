'use client'

import { ChevronRight } from 'lucide-react'
import { formatRelative } from '@/lib/format'
import type { Ticket } from '@/lib/types'
import { CategoryBadge, StatusBadge } from './badges'

export function TicketList({ tickets, onSelect }: { tickets: Ticket[]; onSelect: (t: Ticket) => void }) {
  return (
    <ul className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <button
            type="button"
            onClick={() => onSelect(ticket)}
            className="group flex w-full items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-secondary/60 focus-visible:bg-secondary/60 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring outline-none"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-muted-foreground">#{ticket.id}</span>
                <span className="truncate text-sm font-medium">{ticket.title}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={ticket.status} />
                <CategoryBadge category={ticket.category} />
                <span className="text-xs text-muted-foreground">
                  Updated {formatRelative(ticket.updatedAt)}
                </span>
              </div>
            </div>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
            <span className="sr-only">Open ticket details</span>
          </button>
        </li>
      ))}
    </ul>
  )
}
