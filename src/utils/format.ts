import { parseDayKey, toLocalDayKey } from '@/domain/hydration';
import { t, type MessageKey } from '@/i18n';

const LOCALE = 'pt-BR';

const integerFormatter = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

/** Formats a metric amount using pt-BR thousands separators, e.g. `1.250 ml`. */
export function formatMl(amountMl: number): string {
  return `${integerFormatter.format(Math.round(amountMl))} ml`;
}

export function formatMlValue(amountMl: number): string {
  return integerFormatter.format(Math.round(amountMl));
}

/** Local time in 24h format, e.g. `14:05`. */
export function formatTime(iso: string | Date): string {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Long local date, e.g. `Domingo, 27 de dezembro`. */
export function formatDateLong(date: Date): string {
  const text = new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Short local date, e.g. `27 de dez.`. */
export function formatDateShort(date: Date): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(date);
}

/** Month and year, e.g. `dezembro de 2026`. */
export function formatMonthYear(year: number, monthIndex: number): string {
  const text = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' }).format(
    new Date(year, monthIndex, 15),
  );
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Full date with short weekday for accessibility labels, e.g. `domingo, 27 de dezembro`. */
export function formatDayKeyLong(dayKey: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(parseDayKey(dayKey));
}

export function formatDayKeyShort(dayKey: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' }).format(
    parseDayKey(dayKey),
  );
}

export function weekdayShort(day: number): string {
  return t(`days.short.${day}` as MessageKey);
}

export function weekdayFull(day: number): string {
  return t(`days.full.${day}` as MessageKey);
}

/** Localized interval label for the reminder interval selector. */
export function formatIntervalLabel(minutes: number): string {
  if (minutes < 60) return t('reminders.interval_minutes', { minutes });
  if (minutes === 60) return t('reminders.interval_hour');
  if (minutes % 60 === 0) return t('reminders.interval_hours', { hours: minutes / 60 });
  const hours = Math.floor(minutes / 60);
  return t('reminders.interval_hours_half', { hours });
}

/** Describes a future timestamp relative to the local today. */
export function formatRelativeDayTime(at: Date, now: Date = new Date()): string {
  const time = formatTime(at);
  const dayDiff = Math.round(
    (parseDayKey(toLocalDayKey(at)).getTime() - parseDayKey(toLocalDayKey(now)).getTime()) /
      86_400_000,
  );
  if (dayDiff === 0) return t('reminders.next_today', { time });
  if (dayDiff === 1) return t('reminders.next_tomorrow', { time });
  return t('reminders.next_date', { date: formatDateShort(at), time });
}

export function formatDateTimeShort(iso: string): string {
  const date = new Date(iso);
  return `${formatDateShort(date)} · ${formatTime(date)}`;
}
