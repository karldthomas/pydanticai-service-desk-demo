'use client'

import { AlertCircle } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/format'
import { useArticle } from '@/lib/hooks'
import { CategoryBadge } from './badges'

export function ArticleDialog({
  articleId,
  onOpenChange,
}: {
  articleId: string | null
  onOpenChange: (open: boolean) => void
}) {
  const { data: article, error, isLoading } = useArticle(articleId)

  return (
    <Dialog open={articleId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] gap-0 overflow-y-auto bg-card p-0 sm:max-w-xl">
        {isLoading && (
          <div className="flex flex-col gap-3 p-6" role="status">
            <span className="sr-only">Loading article</span>
            <DialogTitle className="sr-only">Loading article</DialogTitle>
            <Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-4/6" />
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 p-6 text-sm text-destructive" role="alert">
            <AlertCircle className="size-4" aria-hidden="true" />
            <DialogTitle className="text-sm font-normal">Couldn&apos;t load this article.</DialogTitle>
          </div>
        )}
        {article && (
          <article>
            <DialogHeader className="gap-3 border-b p-6 pr-12">
              <div className="flex items-center gap-2">
                <CategoryBadge category={article.category} />
                <span className="text-xs text-muted-foreground">
                  {article.readMinutes} min read · Updated {formatDate(article.updatedAt)}
                </span>
              </div>
              <DialogTitle className="text-xl leading-snug font-semibold text-balance">
                {article.title}
              </DialogTitle>
              <DialogDescription className="leading-relaxed">{article.excerpt}</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-6 p-6">
              {article.body.map((section) => (
                <section key={section.heading} className="flex flex-col gap-2">
                  <h3 className="text-sm font-semibold">{section.heading}</h3>
                  {section.paragraphs?.map((p) => (
                    <p key={p} className="text-sm leading-relaxed text-muted-foreground">
                      {p}
                    </p>
                  ))}
                  {section.steps && (
                    <ol className="flex flex-col gap-2">
                      {section.steps.map((step, i) => (
                        <li key={step} className="flex gap-3 text-sm leading-relaxed">
                          <span
                            aria-hidden="true"
                            className="grid size-5 shrink-0 place-items-center rounded-full bg-accent font-mono text-xs text-accent-foreground"
                          >
                            {i + 1}
                          </span>
                          <span className="text-muted-foreground">{step}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                </section>
              ))}
              <p className="border-t pt-4 text-xs text-muted-foreground">
                Sample article for demo purposes.
              </p>
            </div>
          </article>
        )}
      </DialogContent>
    </Dialog>
  )
}
