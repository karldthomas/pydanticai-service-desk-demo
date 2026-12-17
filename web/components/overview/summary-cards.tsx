'use client'

import { AlertCircle } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { useTicketSummary } from '@/lib/hooks'

export function SummaryCards() {
  const { data, error, isLoading } = useTicketSummary()
  const items = [
    { label: 'Open tickets', value: data?.open },
    { label: 'Awaiting your response', value: data?.awaitingResponse },
    { label: 'Resolved this month', value: data?.resolvedThisMonth },
  ]

  return (
    <section aria-labelledby="summary-title" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 id="summary-title" className="text-sm font-semibold">
          Your requests at a glance
        </h2>
        <span className="text-xs text-muted-foreground">Live ticket data</span>
      </div>
      {error ? (
        <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4" aria-hidden="true" />
          Couldn&apos;t load your ticket summary.
        </p>
      ) : (
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {items.map((item) => (
            <div key={item.label} className="flex flex-col gap-1 rounded-xl border bg-card px-4 py-3">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">
                {isLoading || item.value === undefined ? <Skeleton className="h-8 w-10" /> : item.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
