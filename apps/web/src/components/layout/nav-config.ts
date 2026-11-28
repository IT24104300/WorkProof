import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarDays,
  Clock,
  CreditCard,
  FileText,
  Flag,
  FolderKanban,
  Gauge,
  Home,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Receipt,
  ScrollText,
  Send,
  Settings,
  User,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  href: string;
  /** Key under the "nav" or "settings" namespace in messages/*.json. */
  labelKey: string;
  icon?: LucideIcon;
  /** Only active on an exact path match (surface roots like /staff). */
  exact?: boolean;
  /** Highlight for any path under this prefix instead of under `href`. */
  activePrefix?: string;
}

/** Company console sidebar, in spec §5 sitemap order. */
export const COMPANY_NAV: NavItem[] = [
  { href: '/app/overview', labelKey: 'overview', icon: LayoutDashboard },
  { href: '/app/jobs', labelKey: 'jobs', icon: Briefcase },
  { href: '/app/calendar', labelKey: 'calendar', icon: CalendarDays },
  { href: '/app/dispatch', labelKey: 'dispatch', icon: Send },
  { href: '/app/customers', labelKey: 'customers', icon: Building2 },
  { href: '/app/team', labelKey: 'team', icon: Users },
  { href: '/app/projects', labelKey: 'projects', icon: FolderKanban },
  { href: '/app/quotes', labelKey: 'quotes', icon: FileText },
  { href: '/app/invoices', labelKey: 'invoices', icon: Receipt },
  { href: '/app/payments', labelKey: 'payments', icon: CreditCard },
  { href: '/app/expenses', labelKey: 'expenses', icon: Wallet },
  { href: '/app/reports', labelKey: 'reports', icon: BarChart3 },
  {
    href: '/app/settings/company',
    labelKey: 'settings',
    icon: Settings,
    activePrefix: '/app/settings',
  },
];

/** Company console on phones: the five most-used destinations as bottom tabs. */
export const COMPANY_MOBILE_NAV: NavItem[] = [
  COMPANY_NAV[0]!, // overview
  COMPANY_NAV[1]!, // jobs
  COMPANY_NAV[2]!, // calendar
  COMPANY_NAV[4]!, // customers
  COMPANY_NAV[12]!, // settings
];

/** Staff PWA bottom tabs (max 4-5 for thumb reach). */
export const STAFF_NAV: NavItem[] = [
  { href: '/staff', labelKey: 'myWork', icon: Home, exact: true },
  { href: '/staff/calendar', labelKey: 'calendar', icon: CalendarDays },
  { href: '/staff/time', labelKey: 'time', icon: Clock },
  { href: '/staff/profile', labelKey: 'profile', icon: User },
];

/** Customer portal. */
export const PORTAL_NAV: NavItem[] = [
  { href: '/portal/requests', labelKey: 'requests', icon: ListChecks },
  { href: '/portal/jobs', labelKey: 'jobs', icon: Briefcase },
  { href: '/portal/documents', labelKey: 'documents', icon: FileText },
  { href: '/portal/invoices', labelKey: 'invoices', icon: Receipt },
  { href: '/portal/payments', labelKey: 'payments', icon: CreditCard },
  { href: '/portal/support', labelKey: 'support', icon: LifeBuoy },
];

/** Platform super admin (F16). */
export const ADMIN_NAV: NavItem[] = [
  { href: '/admin', labelKey: 'adminOverview', icon: Gauge, exact: true },
  { href: '/admin/tenants', labelKey: 'tenants', icon: Building2 },
  { href: '/admin/plans', labelKey: 'plans', icon: FileText },
  { href: '/admin/billing', labelKey: 'billing', icon: CreditCard },
  { href: '/admin/feature-flags', labelKey: 'featureFlags', icon: Flag },
  { href: '/admin/support', labelKey: 'support', icon: LifeBuoy },
  { href: '/admin/usage', labelKey: 'usage', icon: BarChart3 },
  { href: '/admin/audit', labelKey: 'audit', icon: ScrollText },
];

/** Settings sub-navigation (labels in the "settings" namespace). */
export const SETTINGS_NAV: NavItem[] = [
  { href: '/app/settings/company', labelKey: 'company' },
  { href: '/app/settings/branches', labelKey: 'branches' },
  { href: '/app/settings/users', labelKey: 'users' },
  { href: '/app/settings/roles', labelKey: 'roles' },
  { href: '/app/settings/job-types', labelKey: 'jobTypes' },
  { href: '/app/settings/checklists', labelKey: 'checklists' },
  { href: '/app/settings/notifications', labelKey: 'notifications' },
  { href: '/app/settings/integrations', labelKey: 'integrations' },
  { href: '/app/settings/subscription', labelKey: 'subscription' },
];

/**
 * Navigation per surface. Layouts pass only the surface name to client components,
 * because icon components cannot cross the server -> client boundary as props.
 */
export const SURFACES = {
  company: { side: COMPANY_NAV, mobile: COMPANY_MOBILE_NAV, home: '/app/overview' },
  staff: { side: null, mobile: STAFF_NAV, home: '/staff' },
  portal: { side: PORTAL_NAV, mobile: PORTAL_NAV.slice(0, 5), home: '/portal/jobs' },
  admin: { side: ADMIN_NAV, mobile: ADMIN_NAV.slice(0, 5), home: '/admin' },
} as const satisfies Record<string, { side: NavItem[] | null; mobile: NavItem[]; home: string }>;

export type Surface = keyof typeof SURFACES;

/** Active when the path equals the item's prefix or sits below it (or exactly, for `exact` items). */
export function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  const prefix = item.activePrefix ?? item.href;
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}
