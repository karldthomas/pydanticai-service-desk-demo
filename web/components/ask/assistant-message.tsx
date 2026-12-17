'use client'

import { ShieldAlert } from 'lucide-react'
import { ArticleCard } from '@/components/desk/article-card'
import { CategoryBadge, PriorityBadge } from '@/components/desk/badges'
import { VpnStatusBody } from '@/components/desk/vpn-status-card'
import { formatTime } from '@/lib/format'
import { getArticlesByIds } from '@/lib/service-desk-client'
import type { AssistantMessage } from '@/lib/types'
import { TicketOfferPanel } from './ticket-offer-panel'

export function AssistantMessageView({
  conversationId,
  message,
  onOpenArticle,
  onConversationChange,
}: {
  conversationId: string
  message: AssistantMessage
  onOpenArticle: (id: string) => void
  onConversationChange: () => void
}) {
  const { response } = message
  const articles = getArticlesByIds(message.articleIds)

  return (
    <div className="flex gap-3">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-sidebar text-xs font-semibold text-sidebar-primary"
      >
        IT
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">
            IT assistant <span className="sr-only">said</span>
          </span>
          <span className="text-xs text-muted-foreground">{formatTime(message.createdAt)}</span>
          <CategoryBadge category={response.category} />
          <PriorityBadge priority={response.priority} />
        </div>

        {response.requires_escalation && (
          <div
            role="alert"
            className="flex gap-3 rounded-xl border border-destructive/30 bg-destructive/8 p-4 text-sm"
          >
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <div className="flex flex-col gap-1">
              <p className="font-semibold text-destructive">This needs a specialist</p>
              <p className="leading-relaxed text-foreground/80">
                The assistant flagged this request for escalation to a human IT team. No action has been
                taken on any account. Confirm below to open a ticket so the right team can follow up.
              </p>
            </div>
          </div>
        )}

        <p className="text-sm leading-relaxed text-pretty">{response.summary}</p>

        {response.troubleshooting_steps.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Troubleshooting steps
            </h3>
            <ol className="flex flex-col gap-2 rounded-xl border bg-background p-4">
              {response.troubleshooting_steps.map((step, i) => (
                <li key={step} className="flex gap-3 text-sm leading-relaxed">
                  <span
                    aria-hidden="true"
                    className="grid size-5 shrink-0 place-items-center rounded-full bg-accent font-mono text-xs text-accent-foreground"
                  >
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        {response.tool_activity && response.tool_activity.length > 0 && (
          <details className="rounded-xl border bg-background">
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium">
              Tool calls and returned data <span className="text-muted-foreground">({response.tool_activity.length})</span>
            </summary>
            <ol className="flex flex-col gap-3 border-t p-4">
              {response.tool_activity.map((activity, index) => (
                <li key={`${activity.tool}-${index}`} className="rounded-lg border p-3">
                  <h3 className="text-sm font-semibold">{activity.label}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{activity.tool}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-muted-foreground">Input</h4>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-xs">{JSON.stringify(activity.input, null, 2)}</pre>
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-semibold text-muted-foreground">Returned data</h4>
                      <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words rounded bg-muted p-2 text-xs">{JSON.stringify(activity.result, null, 2)}</pre>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </details>
        )}

        {message.vpnStatus && (
          <div className="flex flex-col gap-2 rounded-xl border bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Corporate VPN status</h3>
              <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-medium text-warning-foreground">
                Synthetic demo signal
              </span>
            </div>
            <VpnStatusBody status={message.vpnStatus} />
          </div>
        )}

        {articles.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Related articles
            </h3>
            <ul className="grid gap-2 md:grid-cols-2">
              {articles.map((article) => (
                <li key={article.id}>
                  <ArticleCard article={article} onOpen={onOpenArticle} className="h-full" />
                </li>
              ))}
            </ul>
          </div>
        )}

        {message.ticketOffer && (
          <TicketOfferPanel
            conversationId={conversationId}
            messageId={message.id}
            offer={message.ticketOffer}
            category={response.category}
            priority={response.priority}
            onChange={onConversationChange}
          />
        )}
      </div>
    </div>
  )
}
