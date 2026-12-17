'use client'

import Link from 'next/link'
import { AlertCircle } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { TicketList } from '@/components/desk/ticket-list'
import { useTickets } from '@/lib/hooks'
import type { Ticket } from '@/lib/types'
import { cn } from '@/lib/utils'

export function RecentTickets({ className, onSelect }: { className?: string; onSelect: (t: Ticket) => void }) {
  const { data, error, isLoading } = useTickets()

  return (
    <section aria-labelledby="recent-title" className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between">
        <h2 id="recent-title" className="text-sm font-semibold">
          Recent tickets
        </h2>
        <Link href="/tickets" className="text-xs font-medium text-primary hover:underline">
          View all
        </Link>
      </div>
      {isLoading ? (
        <div className="flex flex-col gap-2" role="status">
          <span className="sr-only">Loading tickets</span>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4" aria-hidden="true" />
          Couldn&apos;t load your tickets.
        </p>
      ) : data && data.length > 0 ? (
        <TicketList tickets={data.slice(0, 4)} onSelect={onSelect} />
      ) : (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No tickets yet.
        </p>
      )}
    </section>
  )
}
