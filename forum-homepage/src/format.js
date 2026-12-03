// Small formatting helpers for counts and timestamps.

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1,
});
const monthDay = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const fullDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });
const clockTime = new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' });

/** 1234 -> "1.2k", like the forum does. */
export function formatCount(value) {
  return compactNumber.format(value).toLowerCase();
}

/** Short relative time: "now", "12m", "5h", "3d", "Oct 4", "Oct '23". */
export function shortAgo(iso, now) {
  const date = new Date(iso);
  const diff = now - date.getTime();
  if (!Number.isFinite(diff)) return '–';
  if (diff < MINUTE) return 'now';
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m`;
  if (diff < DAY) return `${Math.floor(diff / HOUR)}h`;
  if (diff < 30 * DAY) return `${Math.floor(diff / DAY)}d`;
  if (date.getFullYear() === new Date(now).getFullYear()) return monthDay.format(date);
  const month = date.toLocaleString('en', { month: 'short' });
  return `${month} '${String(date.getFullYear()).slice(-2)}`;
}

/** Long relative time for screen readers: "5 minutes ago". */
export function longAgo(iso, now) {
  const diff = now - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return 'unknown time';
  if (diff < MINUTE) return 'just now';
  const units = [
    [DAY, 'day'],
    [HOUR, 'hour'],
    [MINUTE, 'minute'],
  ];
  for (const [size, label] of units) {
    if (diff >= size) {
      const count = Math.floor(diff / size);
      return `${count} ${label}${count === 1 ? '' : 's'} ago`;
    }
  }
  return 'just now';
}

export function formatFullDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Unknown date' : fullDate.format(date);
}

export function formatClock(timestamp) {
  return clockTime.format(new Date(timestamp));
}
