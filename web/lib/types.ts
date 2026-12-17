export type Category = 'network' | 'hardware' | 'software' | 'security' | 'access' | 'other'
export type Priority = 'low' | 'medium' | 'high' | 'critical'

export interface ToolActivity {
  tool: string
  label: string
  input: Record<string, unknown>
  result: Record<string, unknown>
}

/** Mirrors the real assistant runtime response shape. */
export interface AssistantResponse {
  summary: string
  category: Category
  priority: Priority
  troubleshooting_steps: string[]
  requires_escalation: boolean
  ticket_id: number | null
  tool_activity?: ToolActivity[]
}

export interface Employee {
  name: string
  email: string
  department: string
  title: string
}

export interface MockSession {
  employee: Employee
  signedInAt: string
}

export type TicketStatus = 'open' | 'in_progress' | 'awaiting_response' | 'resolved'

export interface Ticket {
  id: number
  title: string
  description: string
  status: TicketStatus
  category: Category
  priority: Priority
  createdAt: string
  updatedAt: string
  assignedTeam: string
}

export interface KnowledgeArticle {
  id: string
  title: string
  category: Category
  excerpt: string
  updatedAt: string
  readMinutes: number
  body: { heading: string; paragraphs?: string[]; steps?: string[] }[]
}

export type VpnState = 'operational' | 'degraded' | 'outage'

export interface VpnStatus {
  service: string
  state: VpnState
  message: string
  gateways: { region: string; state: VpnState; latencyMs: number }[]
  lastChecked: string
  source: 'synthetic'
}

export type TicketOfferState = 'offered' | 'dismissed' | 'created'

export interface TicketOffer {
  state: TicketOfferState
  /** Prominent offers come from escalations or explicit user requests. */
  emphasis: 'prominent' | 'optional'
  reason: string
  suggestedTitle: string
  createdTicketId?: number
}

export interface UserMessage {
  id: string
  role: 'user'
  content: string
  createdAt: string
}

export interface AssistantMessage {
  id: string
  role: 'assistant'
  createdAt: string
  response: AssistantResponse
  articleIds: string[]
  vpnStatus?: VpnStatus
  ticketOffer?: TicketOffer
}

export type Message = UserMessage | AssistantMessage

export interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  messages: Message[]
}

export interface TicketSummary {
  open: number
  awaitingResponse: number
  resolvedThisMonth: number
}

export interface NotificationSettings {
  emailUpdates: boolean
  resolvedDigest: boolean
  outageAlerts: boolean
}

export interface SupportPromptSettings {
  name: string
  version: string
  updatedAt: string
  text: string
}
