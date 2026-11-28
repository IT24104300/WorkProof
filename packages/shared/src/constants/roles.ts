import { TENANT_PERMISSIONS, type Permission } from './permissions';

/** System role bundles (spec §3). Seeded once; tenants can add custom roles on top. */
export const SYSTEM_ROLES = {
  owner: {
    name: 'Owner',
    permissions: TENANT_PERMISSIONS,
  },
  admin: {
    name: 'Administrator',
    permissions: TENANT_PERMISSIONS.filter((p) => p !== 'approval.override'),
  },
  operations_manager: {
    name: 'Operations manager',
    permissions: [
      'company.read',
      'user.read',
      'customer.create',
      'customer.read',
      'customer.update',
      'job.create',
      'job.read',
      'job.update',
      'job.assign',
      'job.cancel',
      'job.close',
      'checklist.manage',
      'evidence.read',
      'evidence.upload',
      'approval.request',
      'approval.review',
      'quote.create',
      'quote.read',
      'report.read',
      'audit.read',
    ],
  },
  dispatcher: {
    name: 'Dispatcher',
    permissions: [
      'user.read',
      'customer.read',
      'job.read',
      'job.assign',
      'job.update',
      'evidence.read',
    ],
  },
  supervisor: {
    name: 'Supervisor / inspector',
    permissions: [
      'customer.read',
      'job.read',
      'evidence.read',
      'evidence.upload',
      'approval.request',
      'approval.review',
      'audit.read',
    ],
  },
  field_staff: {
    name: 'Field staff',
    permissions: [
      'job.read_assigned',
      'job.start',
      'evidence.upload',
      'evidence.read',
      'expense.create',
    ],
  },
  finance: {
    name: 'Finance',
    permissions: [
      'customer.read',
      'job.read',
      'quote.create',
      'quote.read',
      'invoice.read',
      'invoice.issue',
      'payment.record',
      'expense.approve',
      'report.read',
      'report.export',
    ],
  },
  subcontractor: {
    name: 'Subcontractor',
    permissions: ['job.read_assigned', 'job.start', 'evidence.upload', 'evidence.read'],
  },
} as const satisfies Record<string, { name: string; permissions: readonly Permission[] }>;

export type SystemRoleKey = keyof typeof SYSTEM_ROLES;
