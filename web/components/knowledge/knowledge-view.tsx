'use client'

import { useDeferredValue, useState } from 'react'
import { AlertCircle, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { ArticleCard } from '@/components/desk/article-card'
import { ArticleDialog } from '@/components/desk/article-dialog'
import { VpnStatusCard } from '@/components/desk/vpn-status-card'
import { CATEGORY_LABELS } from '@/lib/format'
import { useArticles } from '@/lib/hooks'
import type { Category } from '@/lib/types'
import { cn } from '@/lib/utils'

const FILTERS: (Category | 'all')[] = ['all', 'network', 'hardware', 'software', 'security', 'access']

export function KnowledgeView() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<Category | 'all'>('all')
  const [articleId, setArticleId] = useState<string | null>(null)
  const deferredQuery = useDeferredValue(query)
  const { data, error, isLoading } = useArticles(deferredQuery, category)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Knowledge</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Self-service guides from the seeded service desk knowledge base.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-4">
          <div className="relative" role="search">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <label htmlFor="kb-search" className="sr-only">
              Search articles
            </label>
            <Input
              id="kb-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search articles, e.g. “809” or “MFA”"
              className="h-10 bg-card pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={category === f}
                onClick={() => setCategory(f)}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  category === f
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'bg-card text-secondary-foreground hover:bg-secondary',
                )}
              >
                {f === 'all' ? 'All' : CATEGORY_LABELS[f]}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex flex-col gap-2" role="status">
              <span className="sr-only">Loading articles</span>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : error ? (
            <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="size-4" aria-hidden="true" />
              Couldn&apos;t load articles.
            </p>
          ) : data && data.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {data.map((article) => (
                <li key={article.id}>
                  <ArticleCard article={article} onOpen={setArticleId} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center">
              <p className="text-sm font-medium">No articles found</p>
              <p className="text-sm text-muted-foreground">Try another search, or ask IT directly.</p>
            </div>
          )}
        </div>

        <aside aria-label="Service status" className="lg:sticky lg:top-24 lg:self-start">
          <VpnStatusCard id="vpn-status" />
        </aside>
      </div>

      <ArticleDialog articleId={articleId} onOpenChange={(open) => !open && setArticleId(null)} />
    </div>
  )
}
