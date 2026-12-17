'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Loader2, Menu } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useSession } from '@/lib/session-context'
import { NAV_ITEMS } from './nav-items'
import { SidebarNav } from './sidebar-nav'
import { UserMenu } from './user-menu'
import { VpnIndicator } from './vpn-indicator'

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, ready } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)

  useEffect(() => {
    if (ready && !session) router.replace('/')
  }, [session, ready, router])

  if (!ready || !session) {
    return (
      <div className="grid min-h-dvh place-items-center" role="status">
        <Loader2 className="size-5 animate-spin text-muted-foreground" aria-hidden="true" />
        <span className="sr-only">Redirecting to sign in</span>
      </div>
    )
  }

  const current = NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`))

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 hidden w-64 lg:block">
        <SidebarNav />
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 border-none p-0" showCloseButton={false}>
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav onNavigate={() => setDrawerOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-h-dvh flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4 md:px-8">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation"
            >
              <Menu aria-hidden="true" />
            </Button>
            <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
              <ol className="flex items-center gap-2 text-sm">
                <li className="hidden text-muted-foreground sm:block">Service Desk</li>
                <li aria-hidden="true" className="hidden text-muted-foreground/60 sm:block">
                  /
                </li>
                <li className="truncate font-medium" aria-current="page">
                  {current?.label ?? 'Service Desk'}
                </li>
              </ol>
            </nav>
            <VpnIndicator />
            <span className="rounded-full bg-warning px-2.5 py-1 text-xs font-medium text-warning-foreground">
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Cognito connected · training service data</span>
            </span>
            <UserMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>
    </div>
  )
}
