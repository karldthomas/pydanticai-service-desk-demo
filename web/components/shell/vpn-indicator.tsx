'use client'

import Link from 'next/link'
import { useVpnStatus } from '@/lib/hooks'
import { cn } from '@/lib/utils'

export function VpnIndicator() {
  const { data, isLoading } = useVpnStatus()
  const operational = data?.state === 'operational'

  return (
    <Link
      href="/knowledge#vpn-status"
      className="hidden items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring outline-none md:inline-flex"
      title="Synthetic training signal from the service API"
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          isLoading ? 'animate-pulse bg-muted-foreground/40' : operational ? 'bg-success' : 'bg-destructive',
        )}
      />
      {isLoading ? 'Checking VPN…' : operational ? 'VPN service operational' : 'VPN service issue'}
      <span className="sr-only">(synthetic training status)</span>
    </Link>
  )
}
