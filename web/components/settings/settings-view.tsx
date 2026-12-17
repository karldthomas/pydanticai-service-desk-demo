'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { getSettings, getSupportPromptSettings, saveSettings } from '@/lib/service-desk-client'
import { useSession } from '@/lib/session-context'
import type { NotificationSettings } from '@/lib/types'

const OPTIONS: { key: keyof NotificationSettings; label: string; description: string }[] = [
  { key: 'emailUpdates', label: 'Ticket updates by email', description: 'When an IT team replies or changes the status of your ticket.' },
  { key: 'resolvedDigest', label: 'Weekly resolved digest', description: 'A summary of tickets resolved in the last week.' },
  { key: 'outageAlerts', label: 'Service outage alerts', description: 'Notices about VPN, email, or other company-wide outages.' },
]

export function SettingsView() {
  const { session } = useSession()
  const { data, mutate, isLoading, error } = useSWR(session ? ['settings'] : null, getSettings)
  const { data: prompt, isLoading: promptLoading, error: promptError } = useSWR(
    session ? ['settings', 'prompt'] : null,
    getSupportPromptSettings,
  )
  const [draft, setDraft] = useState<NotificationSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'saved' | 'error'>('idle')
  const current = draft ?? data
  const dirty = Boolean(draft && data && OPTIONS.some((o) => draft[o.key] !== data[o.key]))

  async function save() {
    if (!draft) return
    setSaving(true)
    setStatus('idle')
    try {
      const saved = await saveSettings(draft)
      await mutate(saved, { revalidate: false })
      setDraft(null)
      setStatus('saved')
    } catch {
      setStatus('error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Your Cognito profile and saved notification preferences.</p>
      </div>

      <section aria-labelledby="profile-title" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="profile-title" className="font-semibold">Profile</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Profile identity comes from Cognito. Notification preferences are saved to your service desk account; delivery is not configured in this deployment.
          </p>
        </div>
        {session && (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {[
              ['Name', session.employee.name],
              ['Email', session.employee.email],
              ['Department', session.employee.department],
              ['Title', session.employee.title],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section aria-labelledby="notify-title" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:p-6">
        <h2 id="notify-title" className="font-semibold">Notifications</h2>
        {isLoading ? (
          <div className="flex flex-col gap-3" role="status">
            <span className="sr-only">Loading preferences</span>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : error || !current ? (
          <p role="alert" className="text-sm text-destructive">Couldn&apos;t load preferences.</p>
        ) : (
          <>
            <ul className="flex flex-col divide-y">
              {OPTIONS.map((o) => (
                <li key={o.key} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex flex-col gap-0.5">
                    <label htmlFor={o.key} className="text-sm font-medium">{o.label}</label>
                    <p id={`${o.key}-desc`} className="text-sm leading-relaxed text-muted-foreground">{o.description}</p>
                  </div>
                  <Switch
                    id={o.key}
                    checked={current[o.key]}
                    aria-describedby={`${o.key}-desc`}
                    onCheckedChange={(checked) => {
                      setStatus('idle')
                      setDraft({ ...current, [o.key]: checked })
                    }}
                  />
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={save} disabled={!dirty || saving}>
                {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
                {saving ? 'Saving…' : 'Save preferences'}
              </Button>
              {dirty && (
                <Button variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
                  Discard
                </Button>
              )}
              <span aria-live="polite" className="text-sm">
                {status === 'saved' && (
                  <span className="flex items-center gap-1.5 text-success">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    Preferences saved
                  </span>
                )}
                {status === 'error' && <span className="text-destructive">Couldn&apos;t save. Try again.</span>}
              </span>
            </div>
          </>
        )}
      </section>

      <section aria-labelledby="prompt-title" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 md:p-6">
        <div className="flex flex-col gap-1">
          <h2 id="prompt-title" className="font-semibold">Current agent prompt</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Read-only prompt deployed through Amazon Bedrock Prompt Management. Prompt changes are made in the infrastructure template and published by deployment.
          </p>
        </div>
        {promptLoading ? (
          <div className="flex flex-col gap-3" role="status">
            <span className="sr-only">Loading current prompt</span>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : promptError || !prompt ? (
          <p role="alert" className="text-sm text-destructive">Couldn&apos;t load the current agent prompt.</p>
        ) : (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Prompt</dt>
                <dd className="font-medium">{prompt.name}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="text-xs text-muted-foreground">Bedrock version</dt>
                <dd className="font-medium">{prompt.version}</dd>
              </div>
              {prompt.updatedAt && (
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Last updated</dt>
                  <dd className="font-medium">{new Date(prompt.updatedAt).toLocaleString()}</dd>
                </div>
              )}
            </dl>
            <Textarea
              aria-label="Current support agent prompt"
              readOnly
              value={prompt.text}
              className="min-h-64 resize-y font-mono text-xs leading-relaxed"
            />
          </>
        )}
      </section>
    </div>
  )
}
