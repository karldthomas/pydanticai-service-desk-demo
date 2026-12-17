'use client'

import { MessageSquare, Plus } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { formatRelative } from '@/lib/format'
import type { Conversation } from '@/lib/types'
import { cn } from '@/lib/utils'

export function ConversationList({
  conversations,
  isLoading,
  error,
  activeId,
  onSelect,
}: {
  conversations: Conversation[] | undefined
  isLoading: boolean
  error: boolean
  activeId: string | null
  onSelect: (id: string | null) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => onSelect(null)}
        aria-current={activeId === null ? 'true' : undefined}
        className={cn(
          'flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
          activeId === null ? 'border-primary/50 bg-accent text-accent-foreground' : 'hover:bg-secondary',
        )}
      >
        <Plus className="size-4" aria-hidden="true" />
        New conversation
      </button>

      {isLoading ? (
        <div className="flex flex-col gap-2" role="status">
          <span className="sr-only">Loading conversations</span>
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : error ? (
        <p className="text-sm text-destructive" role="alert">
          Couldn&apos;t load conversations.
        </p>
      ) : conversations && conversations.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {conversations.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onSelect(c.id)}
                aria-current={activeId === c.id ? 'true' : undefined}
                className={cn(
                  'flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  activeId === c.id ? 'bg-card shadow-sm ring-1 ring-border' : 'hover:bg-secondary',
                )}
              >
                <MessageSquare className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{c.title}</span>
                  <span className="text-xs text-muted-foreground">{formatRelative(c.updatedAt)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-xs leading-relaxed text-muted-foreground">
          Your conversations will appear here.
        </p>
      )}
    </div>
  )
}
