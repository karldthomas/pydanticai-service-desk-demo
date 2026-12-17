'use client'

import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatTime } from '@/lib/format'
import { useVpnStatus } from '@/lib/hooks'
import type { VpnStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

export function VpnStatusCard({ id, className }: { id?: string; className?: string }) {
  const { data, error, isLoading, isValidating, mutate } = useVpnStatus()

  return (
    <section
      id={id}
      aria-labelledby={id ? `${id}-title` : undefined}
      className={cn('flex scroll-mt-20 flex-col gap-4 rounded-xl border bg-card p-5', className)}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={id ? `${id}-title` : undefined} className="text-sm font-semibold">
            Corporate VPN status
          </h2>
          <p className="text-xs text-muted-foreground">Synthetic gateway signal</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => mutate()}
          disabled={isValidating}
          aria-label="Check VPN status"
        >
          <RefreshCw className={cn(isValidating && 'animate-spin')} aria-hidden="true" />
          {isValidating ? 'Checking…' : 'Check status'}
        </Button>
      </div>

      {isLoading && !data ? (
        <div className="flex flex-col gap-2" role="status">
          <span className="sr-only">Checking VPN status</span>
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ) : error ? (
        <p className="flex items-center gap-2 text-sm text-destructive" role="alert">
          <AlertCircle className="size-4" aria-hidden="true" />
          Couldn&apos;t check the VPN status. Try again.
        </p>
      ) : data ? (
        <VpnStatusBody status={data} />
      ) : null}

      <p className="text-xs leading-relaxed text-muted-foreground">
          Synthetic training signal returned by the authenticated AgentCore Gateway.
      </p>
    </section>
  )
}

export function VpnStatusBody({ status, compact = false }: { status: VpnStatus; compact?: boolean }) {
  const ok = status.state === 'operational'
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-9 place-items-center rounded-full',
            ok ? 'bg-success/12 text-success' : 'bg-destructive/12 text-destructive',
          )}
        >
          <ShieldCheck className="size-4" aria-hidden="true" />
        </span>
        <div className="flex flex-col">
          <span className="text-sm font-medium">{ok ? 'Operational' : 'Issue detected'}</span>
          <span className="text-xs text-muted-foreground">
            Last checked {formatTime(status.lastChecked)}
          </span>
        </div>
      </div>
      {!compact && (
        <ul className="flex flex-col divide-y rounded-lg border bg-background text-sm">
          {status.gateways.map((g) => (
            <li key={g.region} className="flex items-center justify-between px-3 py-2">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn('size-1.5 rounded-full', g.state === 'operational' ? 'bg-success' : 'bg-destructive')}
                />
                {g.region}
              </span>
              <span className="font-mono text-xs text-muted-foreground">{g.latencyMs} ms</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
