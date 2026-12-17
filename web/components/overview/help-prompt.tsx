'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

const EXAMPLES = ['I’m getting VPN error 809', 'My second monitor keeps flickering', 'I need access to a shared drive']

export function HelpPrompt() {
  const router = useRouter()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)

  function start(value: string) {
    const prompt = value.trim()
    if (!prompt) {
      setError('Describe what you need help with to start a conversation.')
      return
    }
    router.push(`/ask?prompt=${encodeURIComponent(prompt)}`)
  }

  return (
    <section
      aria-labelledby="help-title"
      className="flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-sm md:p-8"
    >
      <div className="flex flex-col gap-1">
        <h2 id="help-title" className="text-2xl font-semibold tracking-tight text-balance md:text-3xl">
          How can IT help?
        </h2>
        <p className="leading-relaxed text-muted-foreground">
          Describe the problem in your own words. The assistant will suggest fixes and help you open a
          ticket if you need one.
        </p>
      </div>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          start(text)
        }}
      >
        <label htmlFor="help-request" className="sr-only">
          Describe your issue
        </label>
        <Textarea
          id="help-request"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            if (error) setError(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              start(text)
            }
          }}
          placeholder="e.g. My VPN won’t connect from home and shows error 809"
          rows={3}
          maxLength={2000}
          className="min-h-24 resize-none bg-background text-base md:text-sm"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'help-error' : undefined}
        />
        {error && (
          <p id="help-error" role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2" aria-label="Example requests">
            {EXAMPLES.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => start(example)}
                className="rounded-full border bg-background px-3 py-1 text-xs text-secondary-foreground transition-colors hover:border-primary/40 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring outline-none"
              >
                {example}
              </button>
            ))}
          </div>
          <Button type="submit" size="lg" className="h-10 shrink-0">
            Start a conversation
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </form>
    </section>
  )
}
