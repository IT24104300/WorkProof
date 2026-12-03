/**
 * Date and time helpers for the job screens. Times are stored in UTC; they are
 * shown and entered in the company's time zone, whatever the device is set to.
 */

/** The UTC instant of a wall-clock date and time in a time zone. */
export function zonedToUtc(day: string, time: string, timeZone: string): Date {
  const guess = new Date(`${day}T${time}Z`);
  const inZone = new Date(guess.toLocaleString('en-US', { timeZone }));
  const inUtc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess.getTime() - (inZone.getTime() - inUtc.getTime()));
}

/** "YYYY-MM-DD" and "HH:MM" of an instant in a time zone (for date/time inputs). */
export function utcToZoned(iso: string, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** Today's date in a time zone, "YYYY-MM-DD". */
export function todayIn(timeZone: string, now = new Date()) {
  return utcToZoned(now.toISOString(), timeZone).day;
}

/** A calendar day moved by n days ("YYYY-MM-DD"). */
export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week containing the day. */
export function mondayOf(day: string) {
  const d = new Date(`${day}T12:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7;
  return addDays(day, -dow);
}

export function formatTime(iso: string, locale: string, timeZone: string) {
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone }).format(new Date(iso));
}

export function formatDay(day: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

export function formatWhen(iso: string | null, locale: string, timeZone: string) {
  if (!iso) return null;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(new Date(iso));
}

/** A link that opens directions in the phone's maps app (spec §6.6 navigation link). */
export function mapsLink(site: {
  address: string;
  latitude?: string | null;
  longitude?: string | null;
}) {
  const q = site.latitude && site.longitude ? `${site.latitude},${site.longitude}` : site.address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`;
}

/** A fresh key for one action, so a replay after going offline acts once. */
export function newKey(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}
