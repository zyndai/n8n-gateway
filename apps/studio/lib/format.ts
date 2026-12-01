/** Below one cent (but not zero) four decimals are shown, so a $0.004 charge does not read as $0.00. */
const tiny = (n: number): boolean => n !== 0 && Math.abs(n) < 0.01;

/** "0.5" -> "$0.50", "1234.5" -> "$1,234.50". Null or junk -> an em dash, never "NaN". */
export function formatUsd(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: tiny(n) ? 4 : 2, maximumFractionDigits: tiny(n) ? 4 : 2 }).format(n);
}

/** Sum decimal strings, ignoring nulls. Returns null when nothing could be read. */
export function sumUsd(values: (string | null | undefined)[]): string | null {
  let total = 0;
  let seen = false;
  for (const v of values) {
    const n = Number(v);
    if (v !== null && v !== undefined && v !== '' && Number.isFinite(n)) {
      total += n;
      seen = true;
    }
  }
  return seen ? total.toFixed(6) : null;
}

/** "3 minutes ago" style, in plain English. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} ${m === 1 ? 'minute' : 'minutes'} ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "Today 14:02", "Yesterday", "Jul 7": a plain day for a list. `now` and the time zone are the caller's (the browser
 * or the server's own); a date in the future reads as its date.
 */
export function friendlyWhen(iso: string, now: Date = new Date(), words: { today: string; yesterday: string } = { today: 'Today', yesterday: 'Yesterday' }): string {
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return '';
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = Math.round((day(now) - day(t)) / 86_400_000);
  if (diff === 0) return `${words.today} ${pad(t.getHours())}:${pad(t.getMinutes())}`;
  if (diff === 1) return words.yesterday;
  return t.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** "Wed, November 26". */
export function longDate(now: Date = new Date()): string {
  return now.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' });
}

/** The first word of a name, for "Hello, Maya". Falls back to the whole string. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name.trim();
}

/** A calendar day, "1 Dec 2026", in UTC so it reads the same wherever it is rendered. Empty for a missing or bad date. */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
