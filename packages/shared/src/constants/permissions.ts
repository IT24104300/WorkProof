/**
 * Every permission key in the system (spec §3). Format: `resource.action`.
 * The API enforces these on every request; the web app only uses them to hide UI.
 */
export const PERMISSIONS = {
  // Company
  'company.read': 'View company profile',
  'company.update': 'Edit company profile and settings',
  'branch.manage': 'Create and edit branches',
  // People
  'user.invite': 'Invite users',
  'user.read': 'View users',
  'user.update': 'Edit and deactivate users',
  'role.read': 'View roles',
  'role.manage': 'Create and edit custom roles',
  'role.assign': 'Assign roles to users',
  'attendance.read': 'View attendance and time records',
  // Customers
  'customer.create': 'Create customers',
  'customer.read': 'View customers',
  'customer.update': 'Edit customers, sites and contacts',
  'customer.export': 'Export customer data',
  // Jobs
  'job.create': 'Create jobs',
  'job.read': 'View all jobs',
  'job.read_assigned': 'View jobs assigned to me',
  'job.update': 'Edit jobs',
  'job.assign': 'Assign staff to jobs',
  'job.start': 'Accept, start and submit assigned jobs',
  'job.cancel': 'Cancel jobs',
  'job.close': 'Close and archive jobs',
  'checklist.manage': 'Manage job types and checklist templates',
  // Evidence
  'evidence.upload': 'Upload evidence',
  'evidence.read': 'View evidence',
  'evidence.delete_request': 'Request evidence deletion',
  // Approvals
  'approval.request': 'Send work for approval',
  'approval.review': 'Approve or return work',
  'approval.override': 'Override an approval decision',
  // Finance
  'quote.create': 'Create and send quotes',
  'quote.read': 'View quotes',
  'invoice.read': 'View invoices',
  'invoice.issue': 'Issue invoices',
  'payment.record': 'Record payments',
  'expense.create': 'Submit expenses',
  'expense.approve': 'Approve expenses',
  // Reports
  'report.read': 'View reports and dashboards',
  'report.export': 'Export reports',
  // Audit
  'audit.read': 'View the activity log',
  'audit.correct': 'Add correction notes to the activity log',
  // Platform (super admin only, never granted to tenant roles)
  'tenant.suspend': 'Suspend tenants',
  'plan.manage': 'Manage plans',
  'platform.audit.read': 'Read the platform audit log',
} as const;

export type Permission = keyof typeof PERMISSIONS;

export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

/** Permissions that only platform staff may hold. */
export const PLATFORM_PERMISSIONS: readonly Permission[] = [
  'tenant.suspend',
  'plan.manage',
  'platform.audit.read',
];

export const TENANT_PERMISSIONS: readonly Permission[] = PERMISSION_KEYS.filter(
  (p) => !PLATFORM_PERMISSIONS.includes(p),
);

export function isPermission(value: string): value is Permission {
  return Object.prototype.hasOwnProperty.call(PERMISSIONS, value);
}
