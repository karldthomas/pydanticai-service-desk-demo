'use client'

import Link from 'next/link'
import { ArticleCard } from '@/components/desk/article-card'
import { useArticles } from '@/lib/hooks'
import { cn } from '@/lib/utils'

export function PopularHelp({ className, onOpen }: { className?: string; onOpen: (id: string) => void }) {
  const { data } = useArticles()
  const articles = data?.slice(0, 3) ?? []

  return (
    <section aria-labelledby="popular-title" className={cn('flex flex-col gap-3', className)}>
      <div className="flex items-baseline justify-between">
        <h2 id="popular-title" className="text-sm font-semibold">
          Popular help
        </h2>
        <Link href="/knowledge" className="text-xs font-medium text-primary hover:underline">
          Browse knowledge
        </Link>
      </div>
      <ul className="flex flex-col gap-2">
        {articles.map((article) => (
          <li key={article.id}>
            <ArticleCard article={article} onOpen={onOpen} showExcerpt={false} />
          </li>
        ))}
      </ul>
    </section>
  )
}
