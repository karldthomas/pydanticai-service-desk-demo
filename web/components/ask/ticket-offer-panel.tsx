'use client'

import { useState } from 'react'
import Link from 'next/link'
import { CheckCircle2, Loader2, TicketPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CategoryBadge, PriorityBadge } from '@/components/desk/badges'
import { useRefreshTickets } from '@/lib/hooks'
import { createTicket, dismissTicketOffer } from '@/lib/service-desk-client'
import type { Category, Priority, TicketOffer } from '@/lib/types'
import { cn } from '@/lib/utils'

export function TicketOfferPanel({
  conversationId,
  messageId,
  offer,
  category,
  priority,
  onChange,
}: {
  conversationId: string
  messageId: string
  offer: TicketOffer
  category: Category
  priority: Priority
  onChange: () => void
}) {
  const refreshTickets = useRefreshTickets()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [authorized, setAuthorized] = useState(false)
  const [creating, setCreating] = useState(false)
  const [dismissing, setDismissing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirmCreate() {
    setAuthorized(true)
    setCreating(true)
    setError(null)
    try {
      await createTicket({ conversationId, messageId })
      setConfirmOpen(false)
      await Promise.all([onChange(), refreshTickets()])
    } catch (err) {
      setAuthorized(false)
      setError(err instanceof Error ? err.message : 'The ticket could not be created. Nothing was submitted.')
    } finally {
      setCreating(false)
    }
  }

  async function dismiss() {
    setDismissing(true)
    try {
      await dismissTicketOffer(conversationId, messageId)
      onChange()
    } finally {
      setDismissing(false)
    }
  }

  if (offer.state === 'created' && offer.createdTicketId) {
    return (
      <div role="status" className="flex gap-3 rounded-xl border border-success/30 bg-success/8 p-4 text-sm">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="font-semibold">
            Ticket <span className="font-mono">#{offer.createdTicketId}</span> created
          </p>
          <p className="leading-relaxed text-muted-foreground">
            “{offer.suggestedTitle}” was submitted to the service desk. You&apos;ll find it in{' '}
            <Link href="/tickets" className="font-medium text-primary hover:underline">
              My tickets
            </Link>
            .
          </p>
        </div>
      </div>
    )
  }

  if (offer.state === 'dismissed') {
    return <p className="text-xs text-muted-foreground">No ticket was created for this request.</p>
  }

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between',
        offer.emphasis === 'prominent' ? 'border-primary/30 bg-accent' : 'bg-background',
      )}
    >
      <div className="flex gap-3">
        <TicketPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-medium">
            {offer.emphasis === 'prominent' ? 'Open a ticket for this?' : 'Still stuck?'}
          </p>
          <p className="text-sm leading-relaxed text-muted-foreground">{offer.reason}</p>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button variant="ghost" size="sm" onClick={dismiss} disabled={dismissing}>
          Not now
        </Button>
        <Button
          size="sm"
          variant={offer.emphasis === 'prominent' ? 'default' : 'outline'}
          onClick={() => {
            setError(null)
            setConfirmOpen(true)
          }}
        >
          Create a ticket…
        </Button>
      </div>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (!creating) setConfirmOpen(open)
        }}
      >
        <DialogContent className="bg-card sm:max-w-md" showCloseButton={!creating}>
          <DialogHeader>
            <DialogTitle>Create a support ticket?</DialogTitle>
            <DialogDescription className="leading-relaxed">
              A ticket will be created in the service desk with the details below and your messages
              from this conversation. An IT team will follow up by email.
            </DialogDescription>
          </DialogHeader>
          <dl className="flex flex-col gap-3 rounded-lg border bg-background p-4 text-sm">
            <div className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground">Title</dt>
              <dd className="font-medium">{offer.suggestedTitle}</dd>
            </div>
            <div className="flex flex-wrap gap-2">
              <dt className="sr-only">Classification</dt>
              <dd className="flex flex-wrap gap-2">
                <CategoryBadge category={category} />
                <PriorityBadge priority={priority} />
              </dd>
            </div>
          </dl>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" disabled={creating} />}>Cancel</DialogClose>
            <Button onClick={confirmCreate} disabled={creating} data-authorized={authorized}>
              {creating && <Loader2 className="animate-spin" aria-hidden="true" />}
              {creating ? 'Creating ticket…' : 'Yes, create ticket'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
