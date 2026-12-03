import 'server-only';
import { formatDateTime } from '@workproof/shared';
import { getLocale, getTranslations } from 'next-intl/server';
import type { ActivityEvent, ActivityView } from './types';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/**
 * Fields whose values are safe and meaningful to show. Everything else is named
 * without its value (ids, free text). Personal data never reaches the log anyway:
 * modules record those fields by name only.
 */
const SHOW_VALUE = new Set([
  'status',
  'role',
  'roleKey',
  'customerType',
  'preferredChannel',
  'isPrimary',
  'timezone',
  'countryCode',
  'baseCurrency',
  'defaultLanguage',
  'businessCategory',
  'employmentType',
  'label',
]);
/** Ids and bookkeeping keys that mean nothing to a reader. */
const HIDDEN = /(^id$|Id$|^fields$|^permissions$|^slug$)/;

/** Where each kind of record lives in the company app. */
export function recordHref(entityType: string, entityId: string): string | null {
  switch (entityType) {
    case 'customer':
      return `/app/customers/${entityId}`;
    case 'user':
      return `/app/team/${entityId}`;
    case 'branch':
      return '/app/settings/branches';
    case 'role':
      return '/app/settings/roles';
    case 'invitation':
      return '/app/team';
    case 'tenant':
      return '/app/settings/company';
    case 'job':
      return `/app/jobs/${entityId}`;
    case 'job_type':
      return '/app/settings/job-types';
    case 'checklist':
      return '/app/settings/checklists';
    default:
      return null;
  }
}

/** Builds display models for a page of events, in the viewer's language and the company's time zone. */
export async function describeEvents(
  events: ActivityEvent[],
  timeZone: string,
): Promise<ActivityView[]> {
  const locale = await getLocale();
  const t = await getTranslations('activity');
  const tRole = await getTranslations('roleNames');
  const tPerm = await getTranslations('permissions');

  const when = (iso: string) => formatDateTime(iso, { locale, timeZone });
  const who = (a: ActivityEvent['actor']) => (a ? (a.name ?? t('formerMember')) : t('system'));
  const field = (k: string) => (t.has(`fields.${k}`) ? t(`fields.${k}`) : k);
  const role = (v: unknown) => {
    const key = str(v);
    return key && tRole.has(key) ? tRole(key) : key;
  };
  const value = (k: string, v: unknown) => {
    if (v === null || v === undefined || v === '') return t('emptyValue');
    if (typeof v === 'boolean') return v ? t('yes') : t('no');
    if (k === 'role' || k === 'roleKey') return role(v);
    return str(v);
  };
  const permission = (p: string) => (tPerm.has(p) ? tPerm(p) : p);

  return events.map((e) => {
    const before = isObj(e.before) ? e.before : {};
    const after = isObj(e.after) ? e.after : {};
    const meta = isObj(e.metadata) ? e.metadata : {};

    const params = {
      from: value('role', before.role ?? before.status),
      to: value('role', after.role ?? after.status),
      name: str(after.name),
      label: str(after.label),
      email: str(after.email),
      role: role(after.roleKey),
      rows: Number(meta.rows ?? 0),
    };
    const summary = t.has(`actions.${e.action}`)
      ? t(`actions.${e.action}`, params)
      : t('actions.unknown', { action: e.action });

    const details: string[] = [];
    // Changed fields: values where they are safe to show, names otherwise.
    if (e.action.endsWith('.updated') || e.action.endsWith('_updated')) {
      const keys = [
        ...new Set([
          ...Object.keys(after),
          ...Object.keys(before),
          ...(Array.isArray(after.fields) ? (after.fields as string[]) : []),
        ]),
      ].filter((k) => !HIDDEN.test(k));
      const named: string[] = [];
      for (const k of keys) {
        if (SHOW_VALUE.has(k) && (k in before || k in after)) {
          details.push(
            t('change', { field: field(k), from: value(k, before[k]), to: value(k, after[k]) }),
          );
        } else named.push(field(k));
      }
      if (named.length) details.push(t('changed', { fields: named.join(', ') }));
    }
    // Permission changes: exactly what was added and removed.
    if (Array.isArray(after.permissions)) {
      const old = new Set(
        Array.isArray(before.permissions) ? (before.permissions as string[]) : [],
      );
      const now = new Set(after.permissions as string[]);
      const added = [...now].filter((p) => !old.has(p));
      const removed = [...old].filter((p) => !now.has(p));
      if (added.length) details.push(t('added', { items: added.map(permission).join(', ') }));
      if (removed.length) details.push(t('removed', { items: removed.map(permission).join(', ') }));
    }

    return {
      id: e.id,
      iso: e.occurredAt,
      when: when(e.occurredAt),
      who: who(e.actor),
      summary,
      details,
      reason: e.reason,
      source: e.source,
      requestId: e.requestId,
      isCorrection: e.correctsEventId !== null,
      corrections: e.corrections.map((c) => ({
        id: c.id,
        iso: c.occurredAt,
        when: when(c.occurredAt),
        who: who(c.actor),
        reason: c.reason ?? '',
      })),
      entityType: e.entityType,
      entityId: e.entityId,
      href: recordHref(e.entityType, e.entityId),
    };
  });
}
