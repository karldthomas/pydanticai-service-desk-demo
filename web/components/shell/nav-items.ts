import { BookOpen, LayoutGrid, MessagesSquare, Settings, Ticket } from 'lucide-react'

export const NAV_ITEMS = [
  { href: '/overview', label: 'Overview', icon: LayoutGrid },
  { href: '/ask', label: 'Ask IT', icon: MessagesSquare },
  { href: '/tickets', label: 'My tickets', icon: Ticket },
  { href: '/knowledge', label: 'Knowledge', icon: BookOpen },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const
