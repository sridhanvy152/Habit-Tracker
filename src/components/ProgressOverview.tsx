import { Plus } from 'lucide-react';
import React from 'react';
import { getHabitDoneCount, getWeekTotals } from '../data/habitTemplates';
import { WeekCard } from '../types/habit';
import { formatWeekRange, getTodayIso, getWeekDates } from '../utils/dates';

interface ProgressOverviewProps {
  weeks: WeekCard[];
  penaltyLabel: string;
  canEdit: boolean;
  onSelectWeek: (weekId: string) => void;
  onAddNextWeek: () => void;
  addingWeek: boolean;
}

export const ProgressOverview: React.FC<ProgressOverviewProps> = ({
  weeks,
  penaltyLabel,
  canEdit,
  onSelectWeek,
  onAddNextWeek,
  addingWeek,
}) => {
  const todayIso = getTodayIso();

  const weekSummaries = weeks.map((w) => {
    const totals = getWeekTotals(w);
    const days = getWeekDates(w.startDate);
    const penaltyHabit = w.habits.find((h) => h.isPenaltyHabit);
    const penaltyDone = penaltyHabit ? getHabitDoneCount(w, penaltyHabit.id) : 0;
    const ended = days[6].iso < todayIso;
    const missedPenalty =
      Boolean(penaltyHabit) && ended && penaltyDone < (penaltyHabit?.goal ?? 6);
    return { week: w, totals, missedPenalty, penaltyHabit, penaltyDone };
  });

  const totalVotes = weekSummaries.reduce((acc, s) => acc + s.totals.totalDone, 0);
  const totalGoalVotes = weekSummaries.reduce((acc, s) => acc + s.totals.totalGoal, 0);
  const avgPct =
    totalGoalVotes > 0 ? Math.round((totalVotes / totalGoalVotes) * 100) : 0;
  const totalGoalsMet = weekSummaries.reduce((acc, s) => acc + s.totals.habitsMet, 0);
  const fineWeeks = weekSummaries.filter((s) => s.missedPenalty).length;

  // Build progressive ladder rows for habits that change across weeks
  const trackedIds = [
    'am-mcqs',
    'pm-mcqs',
    'dance',
    'walk-ropes',
    'read-novel',
    'pg-notes',
    'bed-time',
    'screen-limit',
  ];
  const ladderHabits = trackedIds
    .map((id) => {
      const sample = weeks.flatMap((w) => w.habits).find((h) => h.id === id);
      return sample ? { id, label: sample.title.replace(/\s*\([^)]*\)/g, '') } : null;
    })
    .filter((x): x is { id: string; label: string } => Boolean(x));

  return (
    <div className="space-y-8">
      {/* 4 clean hairline metric columns */}
      <section className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#e5e1d7]">
        <div className="p-5">
          <p className="text-xs text-[var(--color-ink-muted)]">Votes cast</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tabular-nums">
            {totalVotes}
            <span className="text-sm font-mono font-normal text-[var(--color-ink-muted)]">
              {' '}/{totalGoalVotes}
            </span>
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[var(--color-ink-muted)]">Overall completion</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[var(--color-olive)] tabular-nums">
            {avgPct}%
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[var(--color-ink-muted)]">Weekly goals met</p>
          <p className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tabular-nums">
            {totalGoalsMet}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[var(--color-ink-muted)]">Missed no-junk weeks</p>
          <p className={`mt-1 font-display text-2xl sm:text-3xl font-bold tabular-nums ${fineWeeks > 0 ? 'text-[var(--color-ochre)]' : 'text-[var(--color-ink)]'}`}>
            {fineWeeks}
            <span className="block font-sans text-[11px] font-normal text-[var(--color-ink-muted)] mt-0.5 truncate">
              {fineWeeks === 0 ? `On track (${penaltyLabel})` : `${fineWeeks} × ${penaltyLabel}`}
            </span>
          </p>
        </div>
      </section>

      {/* Week-by-week completion bars */}
      <section className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
              Week-by-week progress
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
              Select any week to open its habit card.
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={onAddNextWeek}
              disabled={addingWeek}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingWeek ? 'Adding…' : `Add Week ${weeks.length + 1}`}
            </button>
          )}
        </div>

        <div className="space-y-3">
          {weekSummaries.map(({ week, totals, missedPenalty }) => (
            <button
              key={week.id}
              type="button"
              onClick={() => onSelectWeek(week.id)}
              className="w-full text-left grid grid-cols-[120px_1fr_84px] sm:grid-cols-[180px_1fr_110px] items-center gap-3 py-2 px-2 rounded-md hover:bg-[var(--color-paper-alt)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--color-ink)] truncate">
                  {week.title}
                  {missedPenalty && (
                    <span className="text-[var(--color-ochre)] font-medium"> · Fine</span>
                  )}
                </div>
                <div className="font-mono text-[10px] text-[var(--color-ink-muted)] truncate tabular-nums">
                  {formatWeekRange(week.startDate)}
                </div>
              </div>
              <div className="h-3 bg-[var(--color-olive-soft)] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[var(--color-olive)] transition-transform duration-300 ease-out origin-left"
                  style={{ transform: `scaleX(${totals.pct / 100})` }}
                />
              </div>
              <div className="text-right font-mono text-xs tabular-nums text-[var(--color-ink)] whitespace-nowrap">
                {totals.totalDone}/{totals.totalGoal}{' '}
                <span className="text-[var(--color-ink-muted)]">({totals.pct}%)</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Progressive Target Ladder */}
      <section className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-paper-border)]">
          <h2 className="font-display text-xl font-bold text-[var(--color-ink)]">
            Progressive target ladder
          </h2>
          <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
            Track how counts and weekly goals climb across your weeks.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--color-olive)] text-[#faf9f5]">
                <th scope="col" className="text-left py-2.5 px-4 font-semibold whitespace-nowrap">
                  Habit
                </th>
                {weeks.map((w) => (
                  <th
                    key={w.id}
                    scope="col"
                    className="text-left py-2.5 px-3 font-semibold whitespace-nowrap font-mono"
                  >
                    {w.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ladderHabits.map((row, rIdx) => (
                <tr
                  key={row.id}
                  className={`border-b border-[#e5e1d7] ${
                    rIdx % 2 === 1 ? 'bg-[var(--color-paper-alt)]' : 'bg-[var(--color-paper)]'
                  }`}
                >
                  <td className="py-2.5 px-4 font-semibold text-[var(--color-ink)] whitespace-nowrap">
                    {row.label}
                  </td>
                  {weeks.map((w) => {
                    const h = w.habits.find((x) => x.id === row.id);
                    if (!h) {
                      return (
                        <td key={w.id} className="py-2.5 px-3 text-[var(--color-ink-muted)]">
                          —
                        </td>
                      );
                    }
                    const done = getHabitDoneCount(w, h.id);
                    return (
                      <td key={w.id} className="py-2.5 px-3 whitespace-nowrap">
                        <div className="text-[var(--color-ink)] font-medium">{h.title}</div>
                        <div className="font-mono text-[10px] text-[var(--color-ink-muted)] tabular-nums">
                          {done}/{h.goal} done
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
