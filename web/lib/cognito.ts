'use client'

import { Amplify } from 'aws-amplify'
import { fetchAuthSession, getCurrentUser, signIn, signOut } from 'aws-amplify/auth'
import type { Employee, MockSession } from './types'

let configured = false

function configureCognito() {
  if (configured) return
  const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID
  const userPoolClientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID
  if (!userPoolId || !userPoolClientId) throw new Error('Cognito is not configured for this web deployment.')
  Amplify.configure({ Auth: { Cognito: { userPoolId, userPoolClientId, loginWith: { email: true } } } })
  configured = true
}

function profileFromClaims(claims: Record<string, unknown>): MockSession {
  const email = String(claims.email ?? '')
  const employee: Employee = {
    name: String(claims.name ?? email.split('@')[0] ?? 'Employee'),
    email,
    department: String(claims['custom:department'] ?? 'Company directory'),
    title: String(claims['custom:title'] ?? 'Employee'),
  }
  return { employee, signedInAt: new Date().toISOString() }
}

export async function cognitoSignIn(email: string, password: string) {
  configureCognito()
  const result = await signIn({ username: email.trim(), password })
  if (!result.isSignedIn) throw new Error('Your account needs an administrator to finish setup. Contact the service desk.')
  return currentCognitoSession()
}

export async function currentCognitoSession(): Promise<MockSession | null> {
  if (!process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID || !process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID) return null
  configureCognito()
  try {
    await getCurrentUser()
    const session = await fetchAuthSession()
    const claims = session.tokens?.idToken?.payload as Record<string, unknown> | undefined
    return claims ? profileFromClaims(claims) : null
  } catch {
    return null
  }
}

export async function cognitoSignOut() {
  configureCognito()
  await signOut()
}

export async function cognitoIdToken() {
  configureCognito()
  const session = await fetchAuthSession()
  const token = session.tokens?.idToken?.toString()
  if (!token) throw new Error('Your sign-in session expired. Please sign in again.')
  return token
}
