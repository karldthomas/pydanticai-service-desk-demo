'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSWRConfig } from 'swr'
import { cognitoSignIn, cognitoSignOut, currentCognitoSession } from './cognito'
import { initializeLocalSession, mockSignOut } from './service-desk-client'
import type { MockSession } from './types'

interface SessionContextValue {
  session: MockSession | null
  ready: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<MockSession | null>(null)
  const [ready, setReady] = useState(false)
  const { mutate } = useSWRConfig()

  useEffect(() => {
    void currentCognitoSession().then((next) => {
      if (next) initializeLocalSession(next)
      setSession(next)
    }).finally(() => setReady(true))
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const next = await cognitoSignIn(email, password)
    if (!next) throw new Error('Sign-in completed without an active Cognito session.')
    initializeLocalSession(next)
    setSession(next)
  }, [])

  const signOut = useCallback(async () => {
    await cognitoSignOut()
    await mockSignOut()
    setSession(null)
    // Drop every cached response so nothing from this session survives.
    await mutate(() => true, undefined, { revalidate: false })
  }, [mutate])

  const value = useMemo(() => ({ session, ready, signIn, signOut }), [session, ready, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}
