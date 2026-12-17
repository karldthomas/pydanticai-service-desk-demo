'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FlaskConical } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Wordmark } from '@/components/wordmark'
import { NAV_ITEMS } from './nav-items'

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col gap-8 bg-sidebar px-4 py-6 text-sidebar-foreground">
      <div className="flex flex-col gap-1 px-2">
        <Wordmark tone="light" />
        <span className="pl-9 text-xs text-sidebar-foreground/70">IT Service Desk</span>
      </div>

      <nav aria-label="Main" className="flex-1">
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
            const Icon = item.icon
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                    active
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                  )}
                >
                  <Icon className={cn('size-4', active && 'text-sidebar-primary')} aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      <div className="flex gap-2 rounded-lg border border-sidebar-border px-3 py-3 text-xs leading-relaxed text-sidebar-foreground/80">
        <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-sidebar-primary" aria-hidden="true" />
        <p>
          <span className="font-medium text-sidebar-accent-foreground">Cognito secured</span> ·
          The service desk API serves tickets, conversations, knowledge, settings, and the synthetic VPN Gateway.
        </p>
      </div>
    </div>
  )
}
