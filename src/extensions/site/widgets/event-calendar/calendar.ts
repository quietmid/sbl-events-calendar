import { DateTime } from 'luxon';
import type { PublicEvent } from '../../../../lib/events';

const HELSINKI = 'Europe/Helsinki';

export function getMonthRange(date: Date) {
  const start = DateTime.fromObject({ year: date.getFullYear(), month: date.getMonth() + 1, day: 1 }, { zone: HELSINKI });
  return {
    start: start.toJSDate(),
    end: start.plus({ months: 1 }).toJSDate(),
  };
}

export function shiftMonth(date: Date, delta: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1);
}

export function getEventsForMonth(date: Date, events: PublicEvent[]) {
  const { start, end } = getMonthRange(date);
  return events.filter((event) => {
    const eventStart = new Date(event.startDate);
    const eventEnd = event.endDate ? new Date(event.endDate) : eventStart;
    return eventStart < end && eventEnd >= start;
  }).sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
}

export function formatEventDates(startDate: string, endDate: string | null): string {
  const getDate = (value: string) => {
    const date = DateTime.fromISO(value, { zone: HELSINKI });
    return new Date(date.year, date.month - 1, date.day);
  };
  const start = getDate(startDate);
  const end = endDate ? getDate(endDate) : start;
  const startLabel = `${start.getDate()}.${start.getMonth() + 1}.`;
  if (start.toDateString() === end.toDateString()) return startLabel;
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) {
    return `${start.getDate()}.–${end.getDate()}.${end.getMonth() + 1}.`;
  }
  const endLabel = `${end.getDate()}.${end.getMonth() + 1}.`;
  return start.getFullYear() === end.getFullYear()
    ? `${startLabel}–${endLabel}`
    : `${startLabel}${start.getFullYear()}–${endLabel}${end.getFullYear()}`;
}
