'use client'

import { cognitoIdToken } from './cognito'
import type { AssistantResponse } from './types'

const API_URL = process.env.NEXT_PUBLIC_SERVICE_DESK_API_URL

export async function serviceDeskApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_URL) throw new Error('The service desk API is not configured for this web deployment.')
  const token = await cognitoIdToken()
  const response = await fetch(`${API_URL.replace(/\/$/, '')}${path}`, {
    ...init,
    headers: { authorization: token, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'The service desk request failed.')
  return body as T
}

export async function invokeSupportApi(input: {
  prompt: string
  requestId: string
  conversationId: string
}): Promise<AssistantResponse> {
  return serviceDeskApi<AssistantResponse>('/invocations', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ request_id: input.requestId, conversation_id: input.conversationId,
      prompt: input.prompt }),
  })
}
