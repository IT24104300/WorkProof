import { withTenant } from '@workproof/db';
import { callModel } from '../../adapters/ai/openai';
import { AppError } from '../../common/errors/app-error';
import { logger } from '../../common/logger';
import type { AuthContext } from '../../types/express';
import { secretsFor } from '../integrations/integrations.service';
import { financial, operations, quality } from '../reports/reports.service';

/**
 * F15 AI (spec §16), behind strict rules:
 * - off until the company connects its own AI key (Settings > Integrations);
 * - the model only receives aggregate figures, never names, notes or files,
 *   so there is nothing personal to leak and no content to inject instructions;
 * - output is a DRAFT, labelled as AI-generated, listing the figures it used;
 *   nothing is sent to anyone or changed in the system;
 * - every call is logged: feature, model, prompt version, tokens, outcome. Not the content.
 */

const PROMPT_VERSION = 'report-summary-v1';

const SYSTEM = [
  'You write a short plain-English summary of a field-service company report for its owner.',
  'Use ONLY the figures provided. If a figure is missing or zero, say so; never invent numbers.',
  'Do not guess reasons, blame people, or judge legal compliance. No more than 6 sentences.',
].join(' ');

export async function reportSummary(auth: AuthContext, range: { from: string; to: string }) {
  if (!auth.permissions.has('report.read')) throw AppError.forbidden();
  const conn = await secretsFor(auth.tenantId, 'openai');
  if (!conn?.secrets.apiKey) {
    throw new AppError(
      'CONFLICT',
      'AI is not switched on for this company. Connect an AI provider in Settings > Integrations.',
    );
  }
  const q = { ...range, format: 'json' as const };
  const [ops, qual, fin] = await Promise.all([
    operations(auth, q),
    quality(auth, q),
    auth.permissions.has('invoice.read') ? financial(auth, q) : Promise.resolve(null),
  ]);
  // Figures only: counts and totals, no names or free text (data minimisation).
  const figures = {
    period: `${range.from} to ${range.to} (${ops.meta.timeZone})`,
    currency: ops.meta.currency,
    jobsByStatus: ops.jobsByStatus,
    completedJobs: ops.completed,
    averageCompletionHours: ops.averageCompletionHours,
    overdueJobs: ops.overdue.length,
    reworkNow: ops.rework.now,
    approvals: qual.approvals,
    submittedWithMissingEvidence: qual.missingEvidence.submittedWithOverride,
    ...(fin
      ? {
          invoiced: fin.invoiced,
          collected: fin.collected,
          outstanding: fin.outstanding,
          expenses: fin.expenses,
        }
      : {}),
  };
  const model = conn.settings.model || 'gpt-4o-mini';
  let outcome = 'ok';
  try {
    const reply = await callModel({
      apiKey: conn.secrets.apiKey,
      model,
      system: SYSTEM,
      user: JSON.stringify(figures),
    });
    await log(auth, reply.provider, reply.model, reply.inputTokens, reply.outputTokens, outcome);
    return {
      draft: reply.text,
      aiGenerated: true,
      notice: 'Written by AI from the figures below. Check it before sharing.',
      sources: figures,
      model: reply.model,
      promptVersion: PROMPT_VERSION,
    };
  } catch (err) {
    outcome = 'error';
    await log(auth, 'openai', model, 0, 0, outcome);
    logger.warn({ err: (err as Error).message, tenantId: auth.tenantId }, 'AI summary failed');
    throw new AppError('INTERNAL_ERROR', 'The AI service did not answer. Try again later.');
  }
}

async function log(
  auth: AuthContext,
  provider: string,
  model: string,
  inputTokens: number,
  outputTokens: number,
  outcome: string,
) {
  await withTenant(auth.tenantId, (tx) =>
    tx.aiRequest.create({
      data: {
        tenantId: auth.tenantId,
        userId: auth.userId,
        feature: 'report_summary',
        provider,
        model,
        promptVersion: PROMPT_VERSION,
        inputTokens,
        outputTokens,
        outcome,
      },
    }),
  );
}
