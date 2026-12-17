'use client'

import { useEffect, useRef } from 'react'
import { formatTime } from '@/lib/format'
import type { Conversation } from '@/lib/types'
import { AssistantMessageView } from './assistant-message'

export function MessageThread({
  conversation,
  pendingText,
  onOpenArticle,
  onConversationChange,
}: {
  conversation: Conversation | null
  pendingText: string | null
  onOpenArticle: (id: string) => void
  onConversationChange: () => void
}) {
  const endRef = useRef<HTMLDivElement>(null)
  const count = conversation?.messages.length ?? 0

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [count, pendingText])

  return (
    <ol className="flex flex-col gap-6" aria-live="polite" aria-relevant="additions">
      {conversation?.messages.map((message) =>
        message.role === 'user' ? (
          <li key={message.id} className="flex justify-end">
            <UserBubble content={message.content} time={formatTime(message.createdAt)} />
          </li>
        ) : (
          <li key={message.id}>
            <AssistantMessageView
              conversationId={conversation.id}
              message={message}
              onOpenArticle={onOpenArticle}
              onConversationChange={onConversationChange}
            />
          </li>
        ),
      )}
      {pendingText && (
        <>
          <li className="flex justify-end">
            <UserBubble content={pendingText} time="Sending…" />
          </li>
          <li className="flex items-center gap-3" role="status">
            <span className="grid size-8 place-items-center rounded-full bg-sidebar text-xs font-semibold text-sidebar-primary">
              IT
            </span>
            <span className="flex items-center gap-1 rounded-2xl bg-secondary px-4 py-3" aria-hidden="true">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
            </span>
            <span className="text-sm text-muted-foreground">Assistant is reviewing your request…</span>
          </li>
        </>
      )}
      <div ref={endRef} />
    </ol>
  )
}

function UserBubble({ content, time }: { content: string; time: string }) {
  return (
    <div className="flex max-w-[85%] flex-col items-end gap-1">
      <p className="rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line text-primary-foreground">
        {content}
      </p>
      <span className="text-xs text-muted-foreground">
        <span className="sr-only">You · </span>
        {time}
      </span>
    </div>
  )
}
