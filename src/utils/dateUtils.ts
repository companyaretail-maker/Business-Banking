const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function getLocalTodayDate(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function formatISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLongDate(date: Date | string = new Date()): string {
  if (typeof date === 'string') {
    const [y, m, d] = date.split('-').map(Number);
    if (!y || !m || !d) return date;
    const parsed = new Date(y, m - 1, d);
    return parsed.toLocaleDateString('en-US', {
      month: 'long',
      day: '2-digit',
      year: 'numeric',
    });
  }
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: '2-digit',
    year: 'numeric',
  });
}

export function formatShortTimestamp(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getCurrentLoginDateInfo(now: Date = new Date()) {
  const today = getLocalTodayDate(now);
  const iso = formatISODate(today);
  const long = formatLongDate(today);
  const monthLabel = `${MONTH_NAMES[today.getMonth()]} ${today.getFullYear()}`;
  return { today, iso, long, monthLabel };
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const parsed = new Date(y, m - 1, d);
  return (
    parsed.getFullYear() === y &&
    parsed.getMonth() === m - 1 &&
    parsed.getDate() === d
  );
}

export function shiftISODate(iso: string, deltaDays: number): string {
  if (!isValidISODate(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  return formatISODate(dt);
}

export function countDaysInclusive(startISO: string, endISO: string): number {
  if (!isValidISODate(startISO) || !isValidISODate(endISO)) return 0;
  const [sy, sm, sd] = startISO.split('-').map(Number);
  const [ey, em, ed] = endISO.split('-').map(Number);
  const sUtc = Date.UTC(sy, sm - 1, sd);
  const eUtc = Date.UTC(ey, em - 1, ed);
  const diff = Math.round((eUtc - sUtc) / 86400000);
  return Math.max(1, Math.abs(diff) + 1);
}

/**
 * Resolves the effective end date for a statement month relative to the user's current login date.
 * For December 2026: caps at Dec 31, 2026 if past year-end, otherwise uses today's live date
 * (with a Dec 01 floor if evaluated earlier than Dec 2026).
 */
export function getEffectiveStatementEndISO(monthLabel: string, now: Date = new Date()): string | null {
  if (monthLabel === 'December 2026') {
    const todayISO = formatISODate(getLocalTodayDate(now));
    if (todayISO < '2026-12-01') return '2026-12-01';
    if (todayISO > '2026-12-31') return '2026-12-31';
    return todayISO;
  }
  return null;
}
