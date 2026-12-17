'use client'

import { useState } from 'react'
import { useSession } from '@/lib/session-context'
import type { Ticket } from '@/lib/types'
import { ArticleDialog } from '@/components/desk/article-dialog'
import { TicketDetailSheet } from '@/components/desk/ticket-detail-sheet'
import { HelpPrompt } from './help-prompt'
import { SummaryCards } from './summary-cards'
import { RecentTickets } from './recent-tickets'
import { PopularHelp } from './popular-help'

export function OverviewView() {
  const { session } = useSession()
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [articleId, setArticleId] = useState<string | null>(null)
  const firstName = session?.employee.name.split(' ')[0] ?? 'there'

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">Good to see you, {firstName}.</p>
        <h1 className="sr-only">Overview</h1>
      </div>

      <HelpPrompt />
      <SummaryCards />

      <div className="grid gap-8 lg:grid-cols-5">
        <RecentTickets className="lg:col-span-3" onSelect={setTicket} />
        <PopularHelp className="lg:col-span-2" onOpen={setArticleId} />
      </div>

      <TicketDetailSheet ticket={ticket} onOpenChange={(open) => !open && setTicket(null)} />
      <ArticleDialog articleId={articleId} onOpenChange={(open) => !open && setArticleId(null)} />
    </div>
  )
}
