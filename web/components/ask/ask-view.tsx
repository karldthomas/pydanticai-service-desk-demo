'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { History, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ArticleDialog } from '@/components/desk/article-dialog'
import { useConversations } from '@/lib/hooks'
import { sendSupportRequest } from '@/lib/service-desk-client'
import type { Conversation } from '@/lib/types'
import { ConversationList } from './conversation-list'
import { Composer } from './composer'
import { MessageThread } from './message-thread'
import { EmptyConversation } from './empty-conversation'

export function AskView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { data: conversations, mutate, isLoading, error: listError } = useConversations()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [pendingText, setPendingText] = useState<string | null>(null)
  const [sendError, setSendError] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [articleId, setArticleId] = useState<string | null>(null)
  const handledPrompt = useRef(false)

  const active = conversations?.find((c) => c.id === activeId) ?? null

  async function send(text: string) {
    if (pendingText !== null) return false
    setSendError(null)
    setPendingText(text)
    try {
      const updated = await sendSupportRequest(activeId, text)
      setActiveId(updated.id)
      await mutate(
        (prev: Conversation[] | undefined) => [updated, ...(prev ?? []).filter((c) => c.id !== updated.id)],
        { revalidate: false },
      )
      return true
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'The assistant could not respond. Try again.')
      return false
    } finally {
      setPendingText(null)
    }
  }

  const initialPrompt = searchParams.get('prompt')
  useEffect(() => {
    if (!initialPrompt || handledPrompt.current) return
    handledPrompt.current = true
    router.replace('/ask')
    void send(initialPrompt)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt])

  function selectConversation(id: string | null) {
    setActiveId(id)
    setSendError(null)
    setHistoryOpen(false)
  }

  const list = (
    <ConversationList
      conversations={conversations}
      isLoading={isLoading}
      error={Boolean(listError)}
      activeId={activeId}
      onSelect={selectConversation}
    />
  )

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">Ask IT</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Describe an issue and get guided troubleshooting. Tickets are only created when you confirm. Conversation history is kept in this browser session.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" className="lg:hidden" onClick={() => setHistoryOpen(true)}>
            <History aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">History</span>
          </Button>
          <Button onClick={() => selectConversation(null)} disabled={pendingText !== null}>
            <Plus aria-hidden="true" />
            New conversation
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr]">
        <aside aria-label="Conversations" className="hidden lg:block">
          {list}
        </aside>

        <section
          aria-label={active ? `Conversation: ${active.title}` : 'New conversation'}
          className="flex min-h-[60dvh] flex-col overflow-hidden rounded-2xl border bg-card"
        >
          <div className="flex-1 p-4 md:p-6">
            {active || pendingText ? (
              <MessageThread
                conversation={active}
                pendingText={pendingText}
                onOpenArticle={setArticleId}
                onConversationChange={() => mutate()}
              />
            ) : (
              <EmptyConversation onPick={send} />
            )}
          </div>
          <div className="sticky bottom-0 border-t bg-card p-3 md:p-4">
            <Composer
              key={activeId ?? 'new'}
              onSend={send}
              busy={pendingText !== null}
              error={sendError}
            />
          </div>
        </section>
      </div>

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent side="left" className="w-80 bg-background">
          <SheetHeader>
            <SheetTitle>Conversations</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-4">{list}</div>
        </SheetContent>
      </Sheet>

      <ArticleDialog articleId={articleId} onOpenChange={(open) => !open && setArticleId(null)} />
    </div>
  )
}
