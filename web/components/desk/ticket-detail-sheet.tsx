'use client'

import { Lock } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { formatDateTime } from '@/lib/format'
import type { Ticket } from '@/lib/types'
import { CategoryBadge, PriorityBadge, StatusBadge } from './badges'

export function TicketDetailSheet({
  ticket,
  onOpenChange,
}: {
  ticket: Ticket | null
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={ticket !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 bg-card sm:max-w-md">
        {ticket && (
          <>
            <SheetHeader className="gap-2 border-b p-6 pr-12">
              <span className="font-mono text-xs text-muted-foreground">Ticket #{ticket.id}</span>
              <SheetTitle className="text-lg leading-snug text-balance">{ticket.title}</SheetTitle>
              <SheetDescription className="sr-only">Read-only ticket details</SheetDescription>
              <div className="flex flex-wrap gap-2 pt-1">
                <StatusBadge status={ticket.status} />
                <CategoryBadge category={ticket.category} />
                <PriorityBadge priority={ticket.priority} />
              </div>
            </SheetHeader>
            <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
              <section className="flex flex-col gap-2">
                <h3 className="text-sm font-medium">Description</h3>
                <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                  {ticket.description}
                </p>
              </section>
              <dl className="grid grid-cols-2 gap-4 rounded-lg border bg-background p-4 text-sm">
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">Created</dt>
                  <dd>{formatDateTime(ticket.createdAt)}</dd>
                </div>
                <div className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">Last updated</dt>
                  <dd>{formatDateTime(ticket.updatedAt)}</dd>
                </div>
                <div className="col-span-2 flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground">Assigned team</dt>
                  <dd>{ticket.assignedTeam}</dd>
                </div>
              </dl>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                This is a read-only view. To add details, start a conversation in Ask IT and
                mention the ticket number.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
