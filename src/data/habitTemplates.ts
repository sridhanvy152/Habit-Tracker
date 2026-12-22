import { HabitItem, WeekCard, WeekendExtra } from '../types/habit';
import { addDaysIso } from '../utils/dates';

export const DEFAULT_REMINDER_LINE =
  'Insta: Log out/uninstall • Noodles: 1 pack + 2 eggs (+1 fresh if needed)';

export const DEFAULT_QUOTE =
  'Every time you do a habit you cast a vote for the type of person you wish to become.';

export const DEFAULT_PENALTY_LABEL = '₹500 Dhannu';

export const DEFAULT_EXTRAS: WeekendExtra[] = [
  { id: 'call-home', label: 'Sat 7pm: Call home' },
  { id: 'diamond-art', label: 'Sun 30m: Diamond art' },
  { id: 'virtual-date', label: 'Virtual date' },
];

/** Exact 15 habits matching the user's Week 1 Habit Card, with progressive ramp-up metadata */
export const DEFAULT_WEEK_1_HABITS: HabitItem[] = [
  {
    id: 'make-bed',
    title: 'Make bed',
    rule: '2-min: fluff pillow',
    goal: 7,
  },
  {
    id: 'am-mcqs',
    title: '8 AM MCQs (20)',
    rule: '2-min: 2 Qs',
    goal: 5,
    progression: {
      template: '8 AM MCQs ({n})',
      value: 20,
      step: 5,
      everyWeeks: 1,
      maxValue: 80,
      ruleTemplate: '2-min: {r} Qs',
      ruleValue: 2,
      ruleStep: 1,
      goalEveryWeeks: 2,
      goalMax: 7,
    },
  },
  {
    id: 'breakfast',
    title: 'Breakfast',
    rule: '2-min: quick bite',
    goal: 7,
  },
  {
    id: 'greeting-text',
    title: 'Greeting text',
    rule: '2-min: short text',
    goal: 7,
  },
  {
    id: 'lunch',
    title: 'Lunch',
    rule: '2-min: small bite',
    goal: 7,
  },
  {
    id: 'pg-notes',
    title: 'PG exam notes',
    rule: '2-min: 1 heading',
    goal: 5,
    progression: {
      template: 'PG exam notes',
      value: 1,
      step: 0,
      everyWeeks: 2,
      goalEveryWeeks: 2,
      goalMax: 7,
    },
  },
  {
    id: 'dance',
    title: 'Dance (15m)',
    rule: '2-min: 1 song',
    goal: 3,
    progression: {
      template: 'Dance ({n}m)',
      value: 15,
      step: 5,
      everyWeeks: 2,
      maxValue: 45,
      goalEveryWeeks: 2,
      goalMax: 6,
    },
  },
  {
    id: 'walk-ropes',
    title: 'Walk / 100 Ropes',
    rule: '2-min: 10 ropes',
    goal: 3,
    progression: {
      template: 'Walk / {n} Ropes',
      value: 100,
      step: 25,
      everyWeeks: 1,
      maxValue: 400,
      ruleTemplate: '2-min: {r} ropes',
      ruleValue: 10,
      ruleStep: 5,
      goalEveryWeeks: 1,
      goalMax: 6,
    },
  },
  {
    id: 'pm-mcqs',
    title: '8 PM MCQs (20)',
    rule: '2-min: 2 Qs',
    goal: 5,
    progression: {
      template: '8 PM MCQs ({n})',
      value: 20,
      step: 5,
      everyWeeks: 1,
      maxValue: 80,
      ruleTemplate: '2-min: {r} Qs',
      ruleValue: 2,
      ruleStep: 1,
      goalEveryWeeks: 2,
      goalMax: 7,
    },
  },
  {
    id: 'dinner',
    title: 'Dinner',
    rule: '2-min: light bite',
    goal: 7,
  },
  {
    id: 'boil-eggs',
    title: 'Boil eggs (night)',
    rule: '2-min: put eggs in pot',
    goal: 7,
  },
  {
    id: 'read-novel',
    title: 'Read novel (30m)',
    rule: '2-min: 1 page',
    goal: 4,
    progression: {
      template: 'Read novel ({n}m)',
      value: 30,
      step: 5,
      everyWeeks: 2,
      maxValue: 60,
      goalEveryWeeks: 1,
      goalMax: 7,
    },
  },
  {
    id: 'bed-time',
    title: 'Bed by 10:30 PM',
    rule: '2-min: lights off',
    goal: 5,
    progression: {
      template: 'Bed by 10:30 PM',
      value: 1,
      step: 0,
      everyWeeks: 2,
      goalEveryWeeks: 2,
      goalMax: 7,
    },
  },
  {
    id: 'no-junk',
    title: 'No junk/noodles',
    rule: `1x/wk (${DEFAULT_PENALTY_LABEL})`,
    goal: 6,
    isPenaltyHabit: true,
    progression: {
      template: 'No junk/noodles',
      value: 1,
      step: 0,
      everyWeeks: 3,
      goalEveryWeeks: 3,
      goalMax: 7,
    },
  },
  {
    id: 'screen-limit',
    title: 'Screen < 5 hrs',
    rule: '2-min: 15m away',
    goal: 7,
    progression: {
      template: 'Screen < {n} hrs',
      value: 5,
      step: -0.5,
      everyWeeks: 2,
      minValue: 2.5,
    },
  },
];

function formatNumberClean(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

/** Calculates a habit's upgraded target for targetWeekNumber based on its previous state */
export function advanceHabitForWeek(
  habit: HabitItem,
  targetWeekNumber: number,
  autoIncrease: boolean
): HabitItem {
  if (!autoIncrease || !habit.progression) {
    return {
      ...habit,
      progression: habit.progression ? { ...habit.progression } : undefined,
    };
  }

  const p = habit.progression;
  const shouldStepValue =
    p.step !== 0 && p.everyWeeks > 0 && (targetWeekNumber - 1) % p.everyWeeks === 0;
  let nextValue = p.value;
  if (shouldStepValue) {
    nextValue = Math.round((p.value + p.step) * 10) / 10;
    if (typeof p.maxValue === 'number') nextValue = Math.min(nextValue, p.maxValue);
    if (typeof p.minValue === 'number') nextValue = Math.max(nextValue, p.minValue);
  }

  const shouldStepGoal =
    Boolean(p.goalEveryWeeks) &&
    (p.goalEveryWeeks as number) > 0 &&
    (targetWeekNumber - 1) % (p.goalEveryWeeks as number) === 0;
  const nextGoal = shouldStepGoal
    ? Math.min(p.goalMax ?? 7, habit.goal + 1)
    : habit.goal;

  const nextTitle = p.step !== 0
    ? p.template.replace('{n}', formatNumberClean(nextValue))
    : habit.title;

  let nextRule = habit.rule;
  let nextRuleValue = p.ruleValue;
  if (p.ruleTemplate && typeof p.ruleValue === 'number' && typeof p.ruleStep === 'number' && shouldStepValue) {
    nextRuleValue = Math.min(10, p.ruleValue + p.ruleStep);
    nextRule = p.ruleTemplate.replace('{r}', formatNumberClean(nextRuleValue));
  }

  return {
    ...habit,
    title: nextTitle,
    rule: nextRule,
    goal: Math.max(1, Math.min(7, nextGoal)),
    progression: {
      ...p,
      value: nextValue,
      ruleValue: nextRuleValue,
    },
  };
}

export function buildWeekPayloadFromPrevious(
  prev: Pick<WeekCard, 'habits' | 'extras' | 'reminderLine' | 'quote' | 'startDate'>,
  weekNumber: number,
  ownerId: string,
  autoIncrease: boolean,
  updatedBy: string,
  customStartDate?: string
): Omit<WeekCard, 'id' | 'createdAt' | 'updatedAt'> {
  const startDate = customStartDate ?? addDaysIso(prev.startDate, 7);
  const habits = prev.habits.map((h) => advanceHabitForWeek(h, weekNumber, autoIncrease));

  return {
    weekNumber,
    title: `WEEK ${weekNumber}`,
    startDate,
    habits,
    checks: {},
    extras: prev.extras.map((e) => ({ ...e })),
    extraChecks: {},
    reminderLine: prev.reminderLine,
    quote: prev.quote,
    partnerNote: '',
    partnerNoteBy: '',
    ownerId,
    updatedBy,
  };
}

export function buildInitialWeek1(
  startDate: string,
  ownerId: string,
  updatedBy: string,
  penaltyLabel = DEFAULT_PENALTY_LABEL
): Omit<WeekCard, 'id' | 'createdAt' | 'updatedAt'> {
  const habits = DEFAULT_WEEK_1_HABITS.map((h) =>
    h.id === 'no-junk'
      ? {
          ...h,
          rule: `1x/wk (${penaltyLabel})`,
          progression: h.progression ? { ...h.progression } : undefined,
        }
      : {
          ...h,
          progression: h.progression ? { ...h.progression } : undefined,
        }
  );

  return {
    weekNumber: 1,
    title: 'WEEK 1',
    startDate,
    habits,
    checks: {},
    extras: DEFAULT_EXTRAS.map((e) => ({ ...e })),
    extraChecks: {},
    reminderLine: DEFAULT_REMINDER_LINE,
    quote: DEFAULT_QUOTE,
    partnerNote: '',
    partnerNoteBy: '',
    ownerId,
    updatedBy,
  };
}

/** Counts total checks completed for one habit in a week */
export function getHabitDoneCount(week: WeekCard, habitId: string): number {
  let count = 0;
  for (let d = 0; d < 7; d++) {
    if (week.checks?.[`${habitId}_${d}`]) count++;
  }
  return count;
}

/** Detects two consecutive unchecked days prior to or up to today (Never Miss Twice rule) */
export function hasMissedTwice(week: WeekCard, habitId: string, todayIso: string, weekStartIso: string): boolean {
  let consecutiveMisses = 0;
  for (let d = 0; d < 7; d++) {
    const dayIso = addDaysIso(weekStartIso, d);
    if (dayIso >= todayIso) break; // only count completed past days
    const done = Boolean(week.checks?.[`${habitId}_${d}`]);
    if (done) {
      consecutiveMisses = 0;
    } else {
      consecutiveMisses++;
      if (consecutiveMisses >= 2) return true;
    }
  }
  return false;
}

/** Total possible votes (sum of habit goals + weekend extras) and completed votes */
export function getWeekTotals(week: WeekCard) {
  let totalGoal = 0;
  let totalDone = 0;
  let habitsMet = 0;

  for (const h of week.habits) {
    const done = getHabitDoneCount(week, h.id);
    totalGoal += h.goal;
    totalDone += done;
    if (done >= h.goal) habitsMet++;
  }

  const extrasDone = week.extras.reduce(
    (sum, ex) => sum + (week.extraChecks?.[ex.id] ? 1 : 0),
    0
  );

  const pct = totalGoal > 0 ? Math.min(100, Math.round((totalDone / totalGoal) * 100)) : 0;

  return {
    totalGoal,
    totalDone,
    habitsMet,
    habitCount: week.habits.length,
    extrasDone,
    extrasTotal: week.extras.length,
    pct,
  };
}
