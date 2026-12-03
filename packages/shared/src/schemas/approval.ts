import { z } from 'zod';
import { reasonText } from './job';

/** F11 customer approval (spec §6.8, Appendix B). */

export const APPROVAL_DECISIONS = ['approved', 'rejected', 'clarification'] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISIONS)[number];

/** POST /approvals/:id/decision and the customer's link: the spec's Appendix B payload. */
export const approvalDecisionSchema = z
  .object({
    decision: z.enum(APPROVAL_DECISIONS),
    comment: z.string().trim().max(2000).nullable().optional(),
    /** Must match the request's version: a decision on an older submission is refused. */
    requestVersion: z.number().int().min(1),
  })
  .refine((d) => d.decision === 'approved' || (d.comment?.length ?? 0) >= 3, {
    path: ['comment'],
    message: 'reason_required',
  });
export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;

/** POST /jobs/:id/approvals: (re)send the customer an approval link. */
export const approvalRequestSchema = z.object({
  /** A customer contact, or an email address for this request only. */
  contactId: z.string().uuid().optional(),
  email: z.string().trim().toLowerCase().email('email_invalid').max(254).optional(),
  name: z.string().trim().max(120).optional(),
});
export type ApprovalRequestInput = z.infer<typeof approvalRequestSchema>;

/** An authorised manager decides instead of the approver: always with a reason, visibly marked. */
export const approvalOverrideSchema = z.object({
  decision: z.enum(['approved', 'rejected']),
  reason: reasonText,
  requestVersion: z.number().int().min(1),
});
export type ApprovalOverrideInput = z.infer<typeof approvalOverrideSchema>;
