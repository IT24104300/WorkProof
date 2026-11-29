import { getTranslations } from 'next-intl/server';

export interface TimelineEvent {
  id: string;
  /** ISO timestamp. */
  at: string;
  actor: string;
  summary: string;
}

/** Activity timeline shown on every detail page (spec §5; filled by F4 activity events). */
export async function ActivityTimeline({ events = [] }: { events?: TimelineEvent[] }) {
  const t = await getTranslations('record');

  return (
    <section aria-labelledby="activity-heading" className="rounded-lg border p-4">
      <h2 id="activity-heading" className="text-sm font-semibold">
        {t('activity')}
      </h2>
      {events.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t('noActivity')}</p>
      ) : (
        <ol className="mt-3 space-y-3 border-l pl-4">
          {events.map((e) => (
            <li key={e.id} className="text-sm">
              <p>{e.summary}</p>
              <p className="text-xs text-muted-foreground">
                {e.actor} · <time dateTime={e.at}>{new Date(e.at).toLocaleString()}</time>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
