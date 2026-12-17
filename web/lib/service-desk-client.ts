/**
 * Mock service desk client.
 *
 * Everything here runs in the browser against synthetic, in-memory data.
 * The function signatures intentionally never accept an employee ID: a real
 * implementation must call a trusted backend that verifies the Cognito
 * identity token and maps it to an employee server-side, then invokes the
 * IAM-protected AgentCore runtime. No AWS credentials belong in the browser.
 */
import { DEMO_EMPLOYEE, KNOWLEDGE_ARTICLES, seedTickets } from './mock-data'
import { invokeSupportApi, serviceDeskApi } from './api-client'
import type {
  AssistantMessage,
  AssistantResponse,
  Category,
  Conversation,
  KnowledgeArticle,
  MockSession,
  NotificationSettings,
  SupportPromptSettings,
  Ticket,
  TicketOffer,
  TicketStatus,
  TicketSummary,
  UserMessage,
  VpnStatus,
} from './types'

const LATENCY = { fast: 250, normal: 450, assistant: 1100 }

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

interface EmployeeStore {
  tickets: Ticket[]
  conversations: Conversation[]
  settings: NotificationSettings
  nextTicketId: number
}

let session: MockSession | null = null
let store: EmployeeStore | null = null

function createStore(): EmployeeStore {
  return {
    tickets: seedTickets(),
    conversations: [],
    settings: { emailUpdates: true, resolvedDigest: false, outageAlerts: true },
    nextTicketId: 10490,
  }
}

function requireSession(): EmployeeStore {
  if (!session || !store) {
    throw new Error('Not signed in')
  }
  return store
}

export class ServiceDeskError extends Error {}

/* ------------------------------------------------------------------ */
/* Auth (mock only — not Cognito)                                      */
/* ------------------------------------------------------------------ */

export async function mockSignIn(email: string, password: string): Promise<MockSession> {
  await wait(LATENCY.normal)
  if (!email.trim() || !password) {
    throw new ServiceDeskError('Enter your email and password.')
  }
  // The entered credentials are intentionally discarded. Every demo sign-in
  // resolves to the seeded demo employee.
  session = { employee: DEMO_EMPLOYEE, signedInAt: new Date().toISOString() }
  store = createStore()
  return session
}

export async function mockSignOut(): Promise<void> {
  await wait(LATENCY.fast)
  session = null
  store = null
}

/** Keep demo-only screens usable while tickets and the assistant move to the API. */
export function initializeLocalSession(next: MockSession) {
  session = next
  if (!store) store = createStore()
}

/* ------------------------------------------------------------------ */
/* Tickets (read-only + explicitly authorized creation)                */
/* ------------------------------------------------------------------ */

export interface TicketFilters {
  query?: string
  status?: TicketStatus | 'all'
  category?: Category | 'all'
}

export async function listTickets(filters: TicketFilters = {}): Promise<Ticket[]> {
  requireSession()
  const params = new URLSearchParams({ query: filters.query ?? '', status: filters.status ?? 'all', category: filters.category ?? 'all' })
  return serviceDeskApi<Ticket[]>(`/tickets?${params.toString()}`)
}

export async function getTicketSummary(): Promise<TicketSummary> {
  requireSession()
  return serviceDeskApi<TicketSummary>('/tickets/summary')
}

export interface CreateTicketRequest {
  conversationId: string
  messageId: string
}

export async function createTicket(request: CreateTicketRequest): Promise<Ticket> {
  const data = requireSession()
  const conversation = data.conversations.find((c) => c.id === request.conversationId)
  const message = conversation?.messages.find(
    (m): m is AssistantMessage => m.id === request.messageId && m.role === 'assistant',
  )
  if (!conversation || !message || !message.ticketOffer) {
    throw new ServiceDeskError('This conversation has no pending ticket request.')
  }
  if (message.ticketOffer.state === 'created') {
    throw new ServiceDeskError('A ticket was already created for this request.')
  }

  const ticket = await serviceDeskApi<Ticket>('/tickets', {
    method: 'POST',
    body: JSON.stringify({ conversation_id: request.conversationId,
      message_id: request.messageId }),
  })
  data.tickets.unshift(ticket)
  message.ticketOffer = { ...message.ticketOffer, state: 'created', createdTicketId: ticket.id }
  message.response = { ...message.response, ticket_id: ticket.id }
  conversation.updatedAt = ticket.updatedAt
  return { ...ticket }
}

export async function dismissTicketOffer(conversationId: string, messageId: string) {
  const data = requireSession()
  const message = data.conversations
    .find((c) => c.id === conversationId)
    ?.messages.find((m): m is AssistantMessage => m.id === messageId && m.role === 'assistant')
  if (message?.ticketOffer && message.ticketOffer.state === 'offered') {
    await serviceDeskApi('/tickets/dismiss', { method: 'POST',
      body: JSON.stringify({ conversation_id: conversationId, message_id: messageId }) })
    message.ticketOffer = { ...message.ticketOffer, state: 'dismissed' }
  }
}

const TEAM_BY_CATEGORY: Record<Category, string> = {
  network: 'Network Services',
  hardware: 'Workplace Hardware',
  software: 'Desktop Applications',
  security: 'Security Operations',
  access: 'Identity & Access',
  other: 'Service Desk',
}

/* ------------------------------------------------------------------ */
/* Knowledge                                                           */
/* ------------------------------------------------------------------ */

export async function searchArticles(query = '', category: Category | 'all' = 'all') {
  requireSession()
  const params = new URLSearchParams({ query, category })
  return serviceDeskApi<KnowledgeArticle[]>(`/articles?${params.toString()}`)
}

export async function getArticle(id: string): Promise<KnowledgeArticle> {
  requireSession()
  return serviceDeskApi<KnowledgeArticle>(`/articles/${encodeURIComponent(id)}`)
}

export function getArticlesByIds(ids: string[]) {
  return KNOWLEDGE_ARTICLES.filter((a) => ids.includes(a.id))
}

/* ------------------------------------------------------------------ */
/* VPN status (synthetic gateway signal)                               */
/* ------------------------------------------------------------------ */

export async function getVpnStatus(): Promise<VpnStatus> {
  requireSession()
  return serviceDeskApi<VpnStatus>('/vpn-status')
}

/* ------------------------------------------------------------------ */
/* Conversations + mock assistant                                      */
/* ------------------------------------------------------------------ */

export async function listConversations(): Promise<Conversation[]> {
  requireSession()
  return serviceDeskApi<Conversation[]>('/conversations')
}

export async function sendSupportRequest(
  conversationId: string | null,
  text: string,
): Promise<Conversation> {
  const data = requireSession()
  const content = text.trim()
  if (!content) throw new ServiceDeskError('Describe what you need help with.')
  if (content.length > 2000) throw new ServiceDeskError('Keep your message under 2,000 characters.')

  const now = new Date().toISOString()
  let conversation = conversationId
    ? data.conversations.find((c) => c.id === conversationId)
    : undefined

  if (!conversation) {
    conversation = {
      id: uid('conv'),
      title: content.length > 48 ? `${content.slice(0, 45).trimEnd()}…` : content,
      createdAt: now,
      updatedAt: now,
      messages: [],
    }
    data.conversations.unshift(conversation)
  }

  const requestId = uid('req')
  conversation.messages.push({ id: `${requestId}-user`, role: 'user', content, createdAt: now })
  const support = await invokeSupportApi({ prompt: content, requestId, conversationId: conversation.id })
  const suggestedTitle = content.length > 70 ? `${content.slice(0, 67).trimEnd()}…` : content
  const ticketOffer: TicketOffer = {
    state: support.ticket_id ? 'created' : 'offered',
    emphasis: support.requires_escalation || EXPLICIT_TICKET.test(content) ? 'prominent' : 'optional',
    reason: support.requires_escalation
      ? 'This request needs follow-up from a person on the appropriate support team.'
      : 'If the troubleshooting steps do not resolve the issue, create a ticket for follow-up.',
    suggestedTitle,
    ...(support.ticket_id ? { createdTicketId: support.ticket_id } : {}),
  }
  conversation.messages.push({
    id: `${requestId}-assistant`, role: 'assistant', createdAt: new Date().toISOString(),
    response: support, articleIds: [], ticketOffer,
  })
  conversation.updatedAt = new Date().toISOString()
  return structuredClone(conversation)
}

const EXPLICIT_TICKET = /\b(create|open|raise|file|log|submit)\b.{0,20}\b(ticket|request|case)\b/i
const READ_ONLY_TICKETS =
  /\b(status of|check|show|list|what are|where is|any update)\b.{0,30}\b(my )?(tickets?|requests?)\b/i

async function buildAssistantMessage(text: string, data: EmployeeStore): Promise<AssistantMessage> {
  const explicitCreate = EXPLICIT_TICKET.test(text)
  const readOnly = !explicitCreate && READ_ONLY_TICKETS.test(text)

  let response: AssistantResponse
  let articleIds: string[] = []
  let vpnStatus: VpnStatus | undefined
  let suggestedTitle = text.length > 70 ? `${text.slice(0, 67).trimEnd()}…` : text

  if (readOnly) {
    const active = data.tickets.filter((t) => t.status !== 'resolved')
    response = {
      summary:
        active.length === 0
          ? 'You have no active tickets right now. Everything you’ve reported has been resolved.'
          : `You have ${active.length} active ticket${active.length === 1 ? '' : 's'}: ${active
              .map((t) => `#${t.id} “${t.title}” (${t.status.replace('_', ' ')})`)
              .join('; ')}. You can see full details on the My tickets page.`,
      category: 'other',
      priority: 'low',
      troubleshooting_steps: [],
      requires_escalation: false,
      ticket_id: null,
    }
    return {
      id: uid('msg'),
      role: 'assistant',
      createdAt: new Date().toISOString(),
      response,
      articleIds,
    }
  }

  if (/\b809\b/.test(text) || /\bvpn\b/i.test(text)) {
    response = {
      summary:
        'VPN error 809 usually means your device can’t reach the VPN gateway — most often a home router, public Wi-Fi, or local firewall is blocking the connection. The corporate VPN looks healthy right now, so let’s start on your side.',
      category: 'network',
      priority: 'medium',
      troubleshooting_steps: [
        'Confirm you have internet access by opening a public website.',
        'Quit any other VPN or proxy apps that are running.',
        'If you’re on hotel or public Wi-Fi, try a personal hotspot instead.',
        'Fully quit the VPN client from the system tray or menu bar, then reconnect.',
        'Restart your device to reset network adapters, then try once more.',
      ],
      requires_escalation: false,
      ticket_id: null,
    }
    articleIds = ['kb-vpn-809']
    vpnStatus = await getVpnStatus()
    suggestedTitle = 'VPN error 809 when connecting'
  } else if (/phish|suspicious|hack|compromis|malware|virus|ransom|clicked a link|security/i.test(text)) {
    response = {
      summary:
        'This sounds like a possible security incident, so it needs to be reviewed by the Security Operations team. I haven’t made any changes to your account. Create a ticket below to route this to an analyst, and follow the steps in the meantime.',
      category: 'security',
      priority: 'critical',
      troubleshooting_steps: [
        'Don’t click any more links or open attachments from the suspicious message.',
        'Leave the email in your inbox and use the Report Phishing button so Security can review it.',
        'If you entered your password on an unfamiliar page, note the time and the page address for the analyst.',
        'Keep your laptop powered on so Security can review it if needed.',
      ],
      requires_escalation: true,
      ticket_id: null,
    }
    articleIds = ['kb-phishing-report']
    suggestedTitle = 'Possible security incident reported by employee'
  } else if (/monitor|screen|display|dock|laptop|keyboard|mouse|charger|headset|printer/i.test(text)) {
    response = {
      summary:
        'That sounds like a hardware or peripheral issue. A few quick checks usually sort it out; if not, Workplace Hardware can take a look.',
      category: 'hardware',
      priority: 'medium',
      troubleshooting_steps: [
        'Unplug the device or dock for 30 seconds, then reconnect it.',
        'Try a different cable or port if one is available.',
        'Install pending updates from the Software Center, then restart.',
      ],
      requires_escalation: false,
      ticket_id: null,
    }
    articleIds = ['kb-dock-display']
  } else if (/install|software|app|excel|outlook|teams|license|crash|update/i.test(text)) {
    response = {
      summary:
        'This looks like a software issue or request. Many approved apps can be installed or repaired from the Software Center without a ticket.',
      category: 'software',
      priority: 'low',
      troubleshooting_steps: [
        'Open the Software Center and search for the app to install or repair it.',
        'Close and reopen the app after any updates finish.',
        'If the app crashes, note the exact error message for the support team.',
      ],
      requires_escalation: false,
      ticket_id: null,
    }
    articleIds = ['kb-software-request']
  } else if (/access|permission|shared drive|folder|mfa|authenticator|locked/i.test(text)) {
    response = {
      summary:
        'Access requests are handled by Identity & Access and usually need your manager’s approval. If this is about moving your authenticator to a new phone, the linked article walks you through it.',
      category: 'access',
      priority: 'medium',
      troubleshooting_steps: [
        'Note the exact system, folder, or app you need access to.',
        'Ask your manager to confirm the access is needed for your role.',
      ],
      requires_escalation: false,
      ticket_id: null,
    }
    articleIds = ['kb-mfa-new-phone']
  } else {
    response = {
      summary:
        'Thanks — I’ve noted the details. I don’t have a specific fix for this yet, but the Service Desk team can help if you’d like to create a ticket.',
      category: 'other',
      priority: 'low',
      troubleshooting_steps: [],
      requires_escalation: false,
      ticket_id: null,
    }
  }

  let ticketOffer: TicketOffer
  if (response.requires_escalation) {
    ticketOffer = {
      state: 'offered',
      emphasis: 'prominent',
      reason: 'This request needs follow-up from a person on the Security Operations team.',
      suggestedTitle,
    }
  } else if (explicitCreate) {
    ticketOffer = {
      state: 'offered',
      emphasis: 'prominent',
      reason: 'You asked to open a ticket for this request.',
      suggestedTitle,
    }
  } else {
    ticketOffer = {
      state: 'offered',
      emphasis: 'optional',
      reason: 'If the steps above don’t solve it, you can open a ticket.',
      suggestedTitle,
    }
  }

  return {
    id: uid('msg'),
    role: 'assistant',
    createdAt: new Date().toISOString(),
    response,
    articleIds,
    vpnStatus,
    ticketOffer,
  }
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

export async function getSettings(): Promise<NotificationSettings> {
  requireSession()
  return serviceDeskApi<NotificationSettings>('/settings')
}

export async function getSupportPromptSettings(): Promise<SupportPromptSettings> {
  requireSession()
  return serviceDeskApi<SupportPromptSettings>('/settings/prompt')
}

export async function saveSettings(settings: NotificationSettings): Promise<NotificationSettings> {
  requireSession()
  return serviceDeskApi<NotificationSettings>('/settings', {
    method: 'PUT', body: JSON.stringify(settings),
  })
}
