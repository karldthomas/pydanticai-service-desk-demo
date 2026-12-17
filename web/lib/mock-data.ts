import type { Employee, KnowledgeArticle, Ticket } from './types'

// All data in this module is synthetic and exists only for the demo.

export const DEMO_EMPLOYEE: Employee = {
  name: 'Alex Employee',
  email: 'alex.employee@example.test',
  department: 'Finance Operations',
  title: 'Senior Analyst',
}

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()
}

export function seedTickets(): Ticket[] {
  return [
    {
      id: 10482,
      title: 'Second monitor flickers when docked',
      description:
        'External Dell monitor flickers every few seconds when my laptop is connected to the USB-C dock at my desk. Works fine over HDMI directly.',
      status: 'in_progress',
      category: 'hardware',
      priority: 'medium',
      createdAt: hoursAgo(50),
      updatedAt: hoursAgo(3),
      assignedTeam: 'Workplace Hardware',
    },
    {
      id: 10477,
      title: 'Access to Finance shared drive (Q4 close)',
      description:
        'Need read/write access to the Finance-Close-Q4 shared folder for the quarter close. Manager approval from Priya Raman attached.',
      status: 'awaiting_response',
      category: 'access',
      priority: 'medium',
      createdAt: hoursAgo(76),
      updatedAt: hoursAgo(20),
      assignedTeam: 'Identity & Access',
    },
    {
      id: 10469,
      title: 'Excel add-in crashes on launch',
      description:
        'The reporting add-in crashes Excel every time it loads since the latest update. Safe mode opens normally.',
      status: 'open',
      category: 'software',
      priority: 'low',
      createdAt: hoursAgo(120),
      updatedAt: hoursAgo(98),
      assignedTeam: 'Desktop Applications',
    },
    {
      id: 10431,
      title: 'VPN disconnects every 30 minutes',
      description:
        'Corporate VPN drops roughly every 30 minutes when working from home. Reconnecting works but interrupts calls.',
      status: 'resolved',
      category: 'network',
      priority: 'medium',
      createdAt: hoursAgo(310),
      updatedAt: hoursAgo(260),
      assignedTeam: 'Network Services',
    },
    {
      id: 10398,
      title: 'Replacement laptop charger',
      description: 'Laptop charger cable is frayed near the connector. Requesting a replacement.',
      status: 'resolved',
      category: 'hardware',
      priority: 'low',
      createdAt: hoursAgo(380),
      updatedAt: hoursAgo(330),
      assignedTeam: 'Workplace Hardware',
    },
    {
      id: 10352,
      title: 'Install Tableau Desktop',
      description: 'Requesting Tableau Desktop for the new forecasting dashboard project.',
      status: 'resolved',
      category: 'software',
      priority: 'low',
      createdAt: hoursAgo(1100),
      updatedAt: hoursAgo(1040),
      assignedTeam: 'Desktop Applications',
    },
  ]
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'kb-vpn-809',
    title: 'Corporate VPN error 809',
    category: 'network',
    excerpt:
      'Error 809 means the connection to the VPN gateway could not be established, usually because a local network or firewall is blocking it.',
    updatedAt: '2026-11-28T10:00:00.000Z',
    readMinutes: 4,
    body: [
      {
        heading: 'What this error means',
        paragraphs: [
          'Error 809 appears when your device can’t reach the corporate VPN gateway. It is most often caused by a home router, hotel or public Wi-Fi, or a local firewall blocking the traffic the VPN needs.',
          'It rarely means your account has a problem, so you don’t need to change any passwords.',
        ],
      },
      {
        heading: 'Try these steps',
        steps: [
          'Confirm you have a working internet connection by opening a public website.',
          'Disconnect from any other VPN or proxy apps, then try again.',
          'If you’re on public or hotel Wi-Fi, switch to a personal hotspot to rule out a blocked network.',
          'Restart the VPN client completely (quit from the system tray / menu bar), then reconnect.',
          'Restart your device to clear stale network adapters.',
        ],
      },
      {
        heading: 'Still not working?',
        paragraphs: [
          'Check the VPN service status in the Service Desk. If the service is operational and the steps above didn’t help, start a conversation in Ask IT and choose to create a ticket so Network Services can investigate.',
        ],
      },
    ],
  },
  {
    id: 'kb-mfa-new-phone',
    title: 'Moving multi-factor authentication to a new phone',
    category: 'security',
    excerpt:
      'Getting a new phone? Move your authenticator app before you wipe or trade in your old device.',
    updatedAt: '2026-10-14T10:00:00.000Z',
    readMinutes: 3,
    body: [
      {
        heading: 'Before you switch phones',
        paragraphs: [
          'Keep your old phone available until your authenticator is set up on the new one. Your sign-in prompts are tied to the device that is currently registered.',
        ],
      },
      {
        heading: 'Steps',
        steps: [
          'Install the company authenticator app on your new phone.',
          'Open the Security settings page in the employee portal on your computer.',
          'Choose “Add a sign-in method” and scan the QR code with the new phone.',
          'Approve a test prompt on the new phone, then remove the old device from the list.',
        ],
      },
      {
        heading: 'Lost your old phone?',
        paragraphs: [
          'Contact the Service Desk through Ask IT. An analyst will verify your identity before making any changes.',
        ],
      },
    ],
  },
  {
    id: 'kb-dock-display',
    title: 'Fixing external monitors on a USB-C dock',
    category: 'hardware',
    excerpt:
      'Flickering, black screens, or the wrong resolution on a docked monitor? Start with cables and display settings.',
    updatedAt: '2026-09-30T10:00:00.000Z',
    readMinutes: 3,
    body: [
      {
        heading: 'Common causes',
        paragraphs: [
          'Most display issues on a dock come from loose or under-rated cables, outdated dock firmware, or a refresh rate the dock can’t sustain across multiple screens.',
        ],
      },
      {
        heading: 'Steps',
        steps: [
          'Unplug the dock from power and your laptop for 30 seconds, then reconnect.',
          'Reseat the monitor cable at both ends, or try a different cable.',
          'Lower the refresh rate to 60 Hz in display settings.',
          'Install pending updates from the Software Center, which include dock firmware.',
        ],
      },
    ],
  },
  {
    id: 'kb-phishing-report',
    title: 'How to report a suspicious email',
    category: 'security',
    excerpt:
      'Use the Report Phishing button instead of forwarding. Don’t click links or open attachments in messages you’re unsure about.',
    updatedAt: '2026-12-02T10:00:00.000Z',
    readMinutes: 2,
    body: [
      {
        heading: 'If you receive a suspicious email',
        steps: [
          'Don’t click links, open attachments, or reply.',
          'Use the Report Phishing button in your mail client toolbar.',
          'If you already clicked a link or entered credentials, tell IT right away through Ask IT.',
        ],
      },
    ],
  },
  {
    id: 'kb-software-request',
    title: 'Requesting new software',
    category: 'software',
    excerpt:
      'Most approved apps can be installed from the Software Center. Anything else needs a request with a business reason.',
    updatedAt: '2026-08-21T10:00:00.000Z',
    readMinutes: 2,
    body: [
      {
        heading: 'Approved software',
        paragraphs: [
          'Open the Software Center on your laptop and search for the app. Approved titles install without a ticket.',
        ],
      },
      {
        heading: 'Everything else',
        paragraphs: [
          'Start a conversation in Ask IT with the app name and why you need it. You’ll be asked to confirm before a request ticket is created.',
        ],
      },
    ],
  },
]

export const POPULAR_ARTICLE_IDS = ['kb-vpn-809', 'kb-mfa-new-phone', 'kb-dock-display']
