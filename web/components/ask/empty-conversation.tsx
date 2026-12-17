'use client'

import { MessagesSquare } from 'lucide-react'

const EXAMPLES = [
  'I’m getting VPN error 809',
  'I clicked a link in a suspicious email and entered my password',
  'Please open a ticket: my laptop battery drains in an hour',
]

export function EmptyConversation({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="mx-auto flex h-full max-w-md flex-col items-center justify-center gap-5 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent text-accent-foreground">
        <MessagesSquare className="size-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Start a new conversation</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Tell the assistant what&apos;s going on. It will categorize the issue and walk you through
          safe troubleshooting steps.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2" aria-label="Example prompts">
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onPick(example)}
            className="rounded-full border bg-background px-3 py-1.5 text-sm text-secondary-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring outline-none"
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  )
}
