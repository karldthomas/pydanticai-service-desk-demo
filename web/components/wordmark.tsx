import { cn } from '@/lib/utils'

export function Wordmark({ className, tone = 'dark' }: { className?: string; tone?: 'dark' | 'light' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 text-base font-semibold tracking-tight',
        tone === 'light' ? 'text-sidebar-accent-foreground' : 'text-foreground',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-7 place-items-center rounded-md text-sm font-bold',
          tone === 'light'
            ? 'bg-sidebar-primary text-sidebar-primary-foreground'
            : 'bg-primary text-primary-foreground',
        )}
      >
        M
      </span>
      Meridian
    </span>
  )
}
