'use client'

import { useState } from 'react'
import { ArrowUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export function Composer({
  onSend,
  busy,
  error,
}: {
  onSend: (text: string) => Promise<boolean>
  busy: boolean
  error: string | null
}) {
  const [text, setText] = useState('')

  async function submit() {
    const value = text.trim()
    if (!value || busy) return
    const ok = await onSend(value)
    if (ok) setText('')
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <label htmlFor="composer" className="sr-only">
        Message the IT assistant
      </label>
      <div className="flex items-end gap-2 rounded-xl border bg-background p-2 focus-within:ring-2 focus-within:ring-ring/40">
        <Textarea
          id="composer"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              void submit()
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder="Describe your issue… (Shift + Enter for a new line)"
          className="max-h-40 min-h-12 resize-none border-0 bg-transparent px-2 py-1.5 text-base shadow-none focus-visible:ring-0 md:text-sm dark:bg-transparent"
          aria-describedby={error ? 'composer-error' : undefined}
        />
        <Button type="submit" size="icon" disabled={busy || !text.trim()} aria-label={busy ? 'Sending' : 'Send message'}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
        </Button>
      </div>
      {error && (
        <p id="composer-error" role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  )
}
