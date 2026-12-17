'use client'

import { useDeferredValue, useState } from 'react'
import Link from 'next/link'
import { AlertCircle, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { TicketList } from '@/components/desk/ticket-list'
import { TicketDetailSheet } from '@/components/desk/ticket-detail-sheet'
import { CATEGORY_LABELS, STATUS_LABELS } from '@/lib/format'
import { useTickets } from '@/lib/hooks'
import type { Category, Ticket, TicketStatus } from '@/lib/types'

const STATUS_ITEMS = [
  { value: 'all', label: 'All statuses' },
  ...(Object.keys(STATUS_LABELS) as TicketStatus[]).map((s) => ({ value: s, label: STATUS_LABELS[s] })),
]
const CATEGORY_ITEMS = [
  { value: 'all', label: 'All categories' },
  ...(Object.keys(CATEGORY_LABELS) as Category[]).map((c) => ({ value: c, label: CATEGORY_LABELS[c] })),
]

export function TicketsView() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<TicketStatus | 'all'>('all')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [selected, setSelected] = useState<Ticket | null>(null)
  const deferredQuery = useDeferredValue(query)
  const { data, error, isLoading, isValidating, mutate } = useTickets({ query: deferredQuery, status, category })
  const filtered = query !== '' || status !== 'all' || category !== 'all'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">My tickets</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          A read-only view of tickets linked to your Cognito employee account.
        </p>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center" role="search">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="ticket-search" className="sr-only">
            Search tickets
          </label>
          <Input
            id="ticket-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by ID, title, or description"
            className="h-10 bg-card pl-9"
          />
        </div>
        <div className="flex gap-3">
          <Select
            items={STATUS_ITEMS}
            value={status}
            onValueChange={(v) => setStatus((v as TicketStatus | 'all') ?? 'all')}
          >
            <SelectTrigger className="h-10! flex-1 bg-card md:w-44" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            items={CATEGORY_ITEMS}
            value={category}
            onValueChange={(v) => setCategory((v as Category | 'all') ?? 'all')}
          >
            <SelectTrigger className="h-10! flex-1 bg-card md:w-44" aria-label="Filter by category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div aria-busy={isValidating} className="flex flex-col gap-3">
        {isLoading ? (
          <div className="flex flex-col gap-2" role="status">
            <span className="sr-only">Loading tickets</span>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border p-6">
            <p className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="size-4" aria-hidden="true" />
              Couldn&apos;t load your tickets.
            </p>
            <Button variant="outline" size="sm" onClick={() => mutate()}>
              Try again
            </Button>
          </div>
        ) : data && data.length > 0 ? (
          <>
            <p className="text-xs text-muted-foreground" aria-live="polite">
              {data.length} {data.length === 1 ? 'ticket' : 'tickets'}
            </p>
            <TicketList tickets={data} onSelect={setSelected} />
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed p-10 text-center">
            <p className="text-sm font-medium">{filtered ? 'No tickets match your filters' : 'No tickets yet'}</p>
            {filtered ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setQuery('')
                  setStatus('all')
                  setCategory('all')
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" render={<Link href="/ask" />}>
                Ask IT for help
              </Button>
            )}
          </div>
        )}
      </div>

      <TicketDetailSheet ticket={selected} onOpenChange={(open) => !open && setSelected(null)} />
    </div>
  )
}
