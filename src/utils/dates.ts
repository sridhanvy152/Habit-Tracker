const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Returns Monday (YYYY-MM-DD) for the given date (defaults to today local time). */
export function getMondayOfWeek(referenceDate: Date = new Date()): string {
  const d = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
    12,
    0,
    0,
    0
  );
  const day = d.getDay(); // 0=Sun, 1=Mon...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export interface WeekDayInfo {
  index: number;
  letter: string;
  name: string;
  iso: string;
  dayNumber: number;
  monthShort: string;
  isToday: boolean;
  isPast: boolean;
}

export function getWeekDates(startDateIso: string): WeekDayInfo[] {
  const todayIso = getTodayIso();
  return DAY_LETTERS.map((letter, index) => {
    const iso = addDaysIso(startDateIso, index);
    const parsed = parseIsoDate(iso);
    return {
      index,
      letter,
      name: DAY_NAMES[index],
      iso,
      dayNumber: parsed.getDate(),
      monthShort: SHORT_MONTHS[parsed.getMonth()],
      isToday: iso === todayIso,
      isPast: iso < todayIso,
    };
  });
}

export function formatWeekRange(startDateIso: string): string {
  const start = parseIsoDate(startDateIso);
  const end = parseIsoDate(addDaysIso(startDateIso, 6));
  const sm = SHORT_MONTHS[start.getMonth()];
  const em = SHORT_MONTHS[end.getMonth()];
  const sd = start.getDate();
  const ed = end.getDate();
  const sy = start.getFullYear();
  const ey = end.getFullYear();

  if (sy !== ey) {
    return `${sm} ${sd}, ${sy} – ${em} ${ed}, ${ey}`;
  }
  if (sm === em) {
    return `${sm} ${sd} – ${ed}, ${sy}`;
  }
  return `${sm} ${sd} – ${em} ${ed}, ${sy}`;
}

export function formatShortDate(iso: string): string {
  const d = parseIsoDate(iso);
  return `${SHORT_MONTHS[d.getMonth()]} ${d.getDate()}`;
}
