import {
  Activity,
  BotMessageSquare,
  CalendarDays,
  FileText,
  History,
  LayoutDashboard,
  Leaf,
  ScanLine,
  Settings,
  ShoppingBag,
  TrendingUp,
  UserRound,
  type LucideIcon,
} from 'lucide-react'

export type NavSection = 'WORKSPACE' | 'TOOLS & TRACKING' | 'PREFERENCES'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  description: string
  section: NavSection
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  {
    label: 'Dashboard',
    to: '/dashboard',
    icon: LayoutDashboard,
    description: 'Overview of health profile, BMI, scans, and reports',
    section: 'WORKSPACE',
  },
  {
    label: 'My Health Profile',
    to: '/profile',
    icon: UserRound,
    description: 'Manage personal metrics, allergies, goals, and BMI',
    section: 'WORKSPACE',
  },
  {
    label: 'Nutrition Analysis',
    to: '/analysis',
    icon: Activity,
    description: 'Metabolic targets, BMI ring gauge, and macro breakdown',
    section: 'WORKSPACE',
  },
  {
    label: 'NutriScan AI',
    to: '/nutriscan',
    icon: ScanLine,
    description: 'Multi-image OCR, quality checks, TrustScore & barcode lookup',
    section: 'WORKSPACE',
  },
  {
    label: 'Food Recommendations',
    to: '/recommendations',
    icon: Leaf,
    description: 'Allergy-safe personalized food recommendations',
    section: 'WORKSPACE',
  },
  {
    label: 'Meal Planner',
    to: '/meal-planner',
    icon: CalendarDays,
    description: 'Daily Indian meal plans & synced grocery list',
    section: 'WORKSPACE',
  },
  {
    label: 'AI Nutrition Assistant',
    to: '/chat',
    icon: BotMessageSquare,
    description: 'Context-aware RAG Q&A with scan & lab attachments',
    section: 'TOOLS & TRACKING',
  },
  {
    label: 'Health Reports',
    to: '/reports',
    icon: FileText,
    description: 'Upload PDF/image lab reports, trends & biomarker glossary',
    section: 'TOOLS & TRACKING',
  },
  {
    label: 'Progress Tracking',
    to: '/tracking',
    icon: TrendingUp,
    description: 'BMI, weight, scan, and lab report history charts',
    section: 'TOOLS & TRACKING',
  },
  {
    label: 'History & Archive',
    to: '/history',
    icon: History,
    description: 'Search, filter, download, and manage scans & reports',
    section: 'TOOLS & TRACKING',
  },
  {
    label: 'Shopping Picks',
    to: '/shopping',
    icon: ShoppingBag,
    description: 'Pantry staples & checkable grocery shopping list',
    section: 'TOOLS & TRACKING',
  },
  {
    label: 'Settings',
    to: '/settings',
    icon: Settings,
    description: 'Workspace preferences, theme, and privacy controls',
    section: 'PREFERENCES',
  },
]
