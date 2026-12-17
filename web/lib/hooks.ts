'use client'

import useSWR, { useSWRConfig } from 'swr'
import { useCallback } from 'react'
import {
  getArticle,
  getTicketSummary,
  getVpnStatus,
  listConversations,
  listTickets,
  searchArticles,
  type TicketFilters,
} from './service-desk-client'
import { useSession } from './session-context'
import type { Category } from './types'

export function useTickets(filters: TicketFilters = {}) {
  const { session } = useSession()
  return useSWR(
    session ? ['tickets', filters.query ?? '', filters.status ?? 'all', filters.category ?? 'all'] : null,
    () => listTickets(filters),
    { keepPreviousData: true },
  )
}

export function useTicketSummary() {
  const { session } = useSession()
  return useSWR(session ? ['ticket-summary'] : null, getTicketSummary)
}

export function useArticles(query = '', category: Category | 'all' = 'all') {
  return useSWR(['articles', query, category], () => searchArticles(query, category), {
    keepPreviousData: true,
  })
}

export function useArticle(id: string | null) {
  return useSWR(id ? ['article', id] : null, () => getArticle(id as string))
}

export function useVpnStatus() {
  const { session } = useSession()
  return useSWR(session ? ['vpn-status'] : null, getVpnStatus, {
    revalidateOnFocus: false,
  })
}

export function useConversations() {
  const { session } = useSession()
  return useSWR(session ? ['conversations'] : null, listConversations)
}

/** Refresh every ticket-related cache after a confirmed ticket creation. */
export function useRefreshTickets() {
  const { mutate } = useSWRConfig()
  return useCallback(
    () =>
      mutate(
        (key) => Array.isArray(key) && (key[0] === 'tickets' || key[0] === 'ticket-summary'),
      ),
    [mutate],
  )
}
