'use client'

import { BookOpen } from 'lucide-react'
import type { KnowledgeArticle } from '@/lib/types'
import { CATEGORY_LABELS } from '@/lib/format'
import { cn } from '@/lib/utils'

type ArticleSummary = Omit<KnowledgeArticle, 'body'>

export function ArticleCard({
  article,
  onOpen,
  showExcerpt = true,
  className,
}: {
  article: ArticleSummary
  onOpen: (id: string) => void
  showExcerpt?: boolean
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={() => onOpen(article.id)}
      className={cn(
        'group flex w-full items-start gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:border-primary/40 focus-visible:ring-2 focus-visible:ring-ring outline-none',
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
        <BookOpen className="size-4" aria-hidden="true" />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium group-hover:text-primary">{article.title}</span>
        {showExcerpt && (
          <span className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">{article.excerpt}</span>
        )}
        <span className="text-xs text-muted-foreground">
          {CATEGORY_LABELS[article.category]} · {article.readMinutes} min read ·{' '}
          <span className="font-medium text-primary">Open article</span>
        </span>
      </span>
    </button>
  )
}
