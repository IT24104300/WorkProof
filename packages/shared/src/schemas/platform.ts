import { z } from 'zod';
import { MODULE_KEYS, type ModuleKey } from '../constants/modules';
import { reasonText } from './job';

/** F13 reports, F14 integrations, F15 AI, F16 platform administration. */

// ---------------------------------------------------------------------------
// F13 reports
// ---------------------------------------------------------------------------

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date_invalid');

export const reportQuery = z
  .object({
    from: day,
    to: day,
    branchId: z.string().uuid().optional(),
    jobTypeId: z.string().uuid().optional(),
    customerId: z.string().uuid().optional(),
    assigneeId: z.string().uuid().optional(),
    status: z.string().max(200).optional(),
    format: z.enum(['json', 'csv']).default('json'),
  })
  .refine((q) => q.from <= q.to, { path: ['to'], message: 'date_range' })
  .refine(
    (q) =>
      new Date(`${q.to}T00:00:00Z`).getTime() - new Date(`${q.from}T00:00:00Z`).getTime() <=
      366 * 86_400_000,
    { path: ['to'], message: 'range_too_long' },
  );
export type ReportQuery = z.infer<typeof reportQuery>;

// ---------------------------------------------------------------------------
// F14 integrations
// ---------------------------------------------------------------------------

/**
 * The integration catalogue (spec §15). `fields` are the secrets or settings a
 * company enters; `secret` fields are stored encrypted and never shown again.
 * `ready` says whether WorkProof already uses the connection, or only stores it.
 */
export const INTEGRATIONS = {
  // Stored for now; WorkProof sends through the platform's own mail service until this is wired.
  email: {
    category: 'messaging',
    ready: false,
    fields: [
      { key: 'smtpUrl', secret: true },
      { key: 'fromAddress', secret: false },
    ],
  },
  payments: {
    category: 'payments',
    ready: true,
    fields: [
      { key: 'providerName', secret: false },
      { key: 'webhookSecret', secret: true },
    ],
  },
  whatsapp: {
    category: 'messaging',
    ready: false,
    fields: [
      { key: 'phoneNumberId', secret: false },
      { key: 'accessToken', secret: true },
    ],
  },
  sms: {
    category: 'messaging',
    ready: false,
    fields: [
      { key: 'senderId', secret: false },
      { key: 'apiKey', secret: true },
    ],
  },
  maps: { category: 'location', ready: false, fields: [{ key: 'apiKey', secret: true }] },
  calendar: {
    category: 'scheduling',
    ready: false,
    fields: [
      { key: 'clientId', secret: false },
      { key: 'clientSecret', secret: true },
    ],
  },
  accounting: {
    category: 'finance',
    ready: false,
    fields: [
      { key: 'accountId', secret: false },
      { key: 'apiKey', secret: true },
    ],
  },
  openai: {
    category: 'ai',
    ready: true,
    fields: [
      { key: 'apiKey', secret: true },
      { key: 'model', secret: false },
    ],
  },
} as const satisfies Record<
  string,
  { category: string; ready: boolean; fields: readonly { key: string; secret: boolean }[] }
>;
export type IntegrationKey = keyof typeof INTEGRATIONS;
export const INTEGRATION_KEYS = Object.keys(INTEGRATIONS) as IntegrationKey[];

export const connectIntegrationSchema = z.object({
  values: z.record(z.string(), z.string().trim().max(2000)),
});

// ---------------------------------------------------------------------------
// F15 AI
// ---------------------------------------------------------------------------

export const aiReportSummarySchema = z.object({ from: day, to: day });

// ---------------------------------------------------------------------------
// F16 platform
// ---------------------------------------------------------------------------

const money = z
  .union([z.string(), z.number()])
  .transform((v) => String(v))
  .pipe(z.string().regex(/^\d{1,12}(\.\d{1,4})?$/));

export const planSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,39}$/),
  name: z.string().trim().min(1).max(80),
  priceMonthly: money,
  currency: z.string().regex(/^[A-Z]{3}$/),
  limits: z.object({
    users: z.number().int().min(1).nullable().optional(),
    jobsPerMonth: z.number().int().min(1).nullable().optional(),
    storageGb: z.number().int().min(1).nullable().optional(),
  }),
  modules: z.array(z.enum(MODULE_KEYS as [ModuleKey, ...ModuleKey[]])).min(1),
  active: z.boolean().default(true),
});
export type PlanInput = z.infer<typeof planSchema>;

export const SUBSCRIPTION_STATUSES = ['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED'] as const;
export const setSubscriptionSchema = z.object({
  planId: z.string().uuid(),
  status: z.enum(SUBSCRIPTION_STATUSES),
  currentPeriodEnd: z.iso.datetime({ offset: true }),
});

export const tenantStatusSchema = z.object({ reason: reasonText });

export const supportAccessRequestSchema = z.object({
  tenantId: z.string().uuid(),
  reason: reasonText,
  /** How long, once approved. At most 4 hours. */
  hours: z.number().int().min(1).max(4).default(1),
});
export const supportAccessDecisionSchema = z.object({ approve: z.boolean() });

export const featureFlagSchema = z.object({
  description: z.string().trim().min(1).max(200),
  enabled: z.boolean(),
  tenantIds: z.array(z.string().uuid()).max(500).default([]),
});
