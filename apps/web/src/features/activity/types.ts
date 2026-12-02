/** Mirror of the API's ActivityEventDto (apps/api audit.mapper.ts). */
export interface ActivityActor {
  id: string;
  name: string | null;
}

export interface ActivityEvent {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  occurredAt: string;
  /** null = done automatically by the system. */
  actor: ActivityActor | null;
  source: 'user' | 'system' | 'platform' | 'integration';
  reason: string | null;
  requestId: string | null;
  before: unknown;
  after: unknown;
  metadata: unknown;
  correctsEventId: string | null;
  corrections: {
    id: string;
    reason: string | null;
    occurredAt: string;
    actor: ActivityActor | null;
  }[];
}

/** An event ready to show: every string already translated and formatted. */
export interface ActivityView {
  id: string;
  iso: string;
  when: string;
  who: string;
  summary: string;
  details: string[];
  reason: string | null;
  source: ActivityEvent['source'];
  requestId: string | null;
  isCorrection: boolean;
  corrections: { id: string; iso: string; when: string; who: string; reason: string }[];
  entityType: string;
  entityId: string;
  /** Where the record lives in the app, when it has a page. */
  href: string | null;
}
