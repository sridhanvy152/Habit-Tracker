import { Check, Pencil, Trash2 } from 'lucide-react';
import React, { useState } from 'react';
import {
  getHabitDoneCount,
  getWeekTotals,
  hasMissedTwice,
} from '../data/habitTemplates';
import { SCHEMA_LIMITS, WeekCard } from '../types/habit';
import { formatWeekRange, getTodayIso, getWeekDates } from '../utils/dates';
import { AvatarBadge } from './AvatarBadge';

interface HabitCardViewProps {
  week: WeekCard;
  previousWeek?: WeekCard | null;
  canEdit: boolean;
  canDelete?: boolean;
  canLeaveNote: boolean;
  readOnlyPreview?: boolean;
  onToggleCheck?: (habitId: string, dayIndex: number, nextValue: boolean) => void;
  onToggleExtra?: (extraId: string, nextValue: boolean) => void;
  onEditWeek?: () => void;
  onDeleteWeek?: () => void;
  onSaveNote?: (note: string) => Promise<void>;
  onQuickAddHabit?: (habit: { title: string; rule: string; goal: number; stepPerWeek?: number }) => Promise<void>;
  ownerName?: string;
  ownerAvatar?: string;
}

export const HabitCardView: React.FC<HabitCardViewProps> = ({
  week,
  previousWeek,
  canEdit,
  canDelete = false,
  canLeaveNote,
  readOnlyPreview = false,
  onToggleCheck,
  onToggleExtra,
  onEditWeek,
  onDeleteWeek,
  onSaveNote,
  onQuickAddHabit,
  ownerName,
  ownerAvatar,
}) => {
  const days = getWeekDates(week.startDate);
  const todayIso = getTodayIso();
  const totals = getWeekTotals(week);
  const [recentKey, setRecentKey] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState(week.partnerNote || '');
  const [savingNote, setSavingNote] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newRule, setNewRule] = useState('');
  const [newGoal, setNewGoal] = useState(5);
  const [newStep, setNewStep] = useState(0);
  const [addingHabit, setAddingHabit] = useState(false);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onQuickAddHabit || !newTitle.trim() || addingHabit) return;
    setAddingHabit(true);
    try {
      await onQuickAddHabit({
        title: newTitle.trim(),
        rule: newRule.trim() || '2-min: start small',
        goal: newGoal,
        stepPerWeek: newStep,
      });
      setNewTitle('');
      setNewRule('');
      setNewGoal(5);
      setNewStep(0);
      setAddOpen(false);
    } finally {
      setAddingHabit(false);
    }
  };

  const prevTitleById = new Map<string, { title: string; goal: number }>();
  if (previousWeek) {
    for (const h of previousWeek.habits) {
      prevTitleById.set(h.id, { title: h.title, goal: h.goal });
    }
  }

  const handleToggle = (habitId: string, dayIndex: number, current: boolean) => {
    if (!canEdit || readOnlyPreview || !onToggleCheck) return;
    const key = `${habitId}_${dayIndex}`;
    setRecentKey(key);
    onToggleCheck(habitId, dayIndex, !current);
    window.setTimeout(() => {
      setRecentKey((prev) => (prev === key ? null : prev));
    }, 200);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveNote || savingNote) return;
    setSavingNote(true);
    try {
      await onSaveNote(noteDraft);
      setNoteOpen(false);
    } finally {
      setSavingNote(false);
    }
  };

  const penaltyHabit = week.habits.find((h) => h.isPenaltyHabit);
  const penaltyDone = penaltyHabit ? getHabitDoneCount(week, penaltyHabit.id) : 0;
  const weekEnded = days[6].iso < todayIso;
  const penaltyShortfall =
    Boolean(penaltyHabit) &&
    penaltyDone < (penaltyHabit?.goal ?? 6) &&
    (weekEnded || days.filter((d) => d.isPast && !week.checks?.[`${penaltyHabit?.id}_${d.index}`]).length > 7 - (penaltyHabit?.goal ?? 6));

  return (
    <article
      className="print-card bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[5px] border-t-[var(--color-olive)] rounded-lg overflow-hidden shadow-[0_1px_2px_rgba(30,35,27,0.04)] flex flex-col"
      aria-label={`${week.title} Habit Card`}
    >
      {/* Top Card Header — faithful to printed Habit Card */}
      <div className="px-4 sm:px-5 pt-4 pb-3 flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div className="flex items-center gap-2.5 min-w-0">
            {!readOnlyPreview && (ownerAvatar || ownerName) && (
              <AvatarBadge name={ownerName} src={ownerAvatar} size="xs" />
            )}
            <h2 className="font-display text-xl sm:text-[22px] font-bold tracking-tight text-[var(--color-ink)] leading-tight whitespace-nowrap">
              {week.title} <span aria-hidden="true" className="text-[var(--color-ink-muted)] font-normal">·</span> HABIT CARD
            </h2>
          </div>

          <div className="flex items-baseline gap-1.5 text-xs sm:text-[13px] text-[var(--color-ink-muted)] shrink-0">
            <span className="font-medium">Of:</span>
            <span className="font-mono text-[12px] text-[var(--color-ink)] border-b border-[var(--color-ink-muted)]/50 pb-0.5 tabular-nums whitespace-nowrap">
              {formatWeekRange(week.startDate)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)]">
          <p className="leading-snug">
            Never miss twice <span aria-hidden="true">·</span> Tick right after completing
          </p>
          <div className="flex items-center gap-3 shrink-0">
            <span className="font-mono text-[11px] tabular-nums text-[var(--color-ink)]">
              {totals.totalDone}/{totals.totalGoal} <span className="text-[var(--color-ink-muted)]">({totals.pct}%)</span>
            </span>
            {!readOnlyPreview && canEdit && onEditWeek && (
              <button
                type="button"
                onClick={onEditWeek}
                className="no-print inline-flex items-center gap-1 text-[11px] font-medium text-[var(--color-olive)] hover:text-[var(--color-olive-dark)] hover:underline underline-offset-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)]"
                aria-label={`Edit ${week.title}`}
              >
                <Pencil className="w-3 h-3" />
                Edit
              </button>
            )}
            {!readOnlyPreview && canDelete && onDeleteWeek && (
              <button
                type="button"
                onClick={onDeleteWeek}
                className="no-print inline-flex items-center text-[var(--color-ink-muted)] hover:text-[var(--color-ochre)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-ochre)]"
                aria-label={`Delete ${week.title}`}
                title={`Delete ${week.title}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Hairline completion bar */}
        <div
          className="h-1 w-full bg-[var(--color-olive-soft)] rounded-full overflow-hidden mt-1"
          role="progressbar"
          aria-valuenow={totals.pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${week.title} completion`}
        >
          <div
            className="h-full bg-[var(--color-olive)] transition-transform duration-300 ease-out origin-left"
            style={{ transform: `scaleX(${totals.pct / 100})` }}
          />
        </div>
      </div>

      {/* Main Olive-Sage Table */}
      <div className="overflow-x-auto px-3 sm:px-5">
        <table className="w-full border-collapse min-w-[430px]">
          <thead>
            <tr className="bg-[var(--color-olive)] text-[#faf9f5]">
              <th
                scope="col"
                className="text-left text-xs font-semibold py-2 pl-2.5 pr-2 w-[48%]"
              >
                Habit &amp; 2-Min Rule
              </th>
              {days.map((day) => (
                <th
                  key={day.iso}
                  scope="col"
                  className={`text-center py-1.5 px-0.5 w-[6%] font-semibold ${
                    day.isToday ? 'bg-[var(--color-olive-dark)]' : ''
                  }`}
                >
                  <div className="text-[11px] leading-none">{day.letter}</div>
                  <div
                    className={`font-mono text-[10px] leading-none mt-0.5 tabular-nums ${
                      day.isToday ? 'text-[#faf9f5] font-semibold' : 'text-[#e2e6dc]'
                    }`}
                  >
                    {day.dayNumber}
                  </div>
                </th>
              ))}
              <th
                scope="col"
                className="text-center text-xs font-semibold py-2 pl-1 pr-2 w-[10%]"
              >
                Goal
              </th>
            </tr>
          </thead>

          <tbody>
            {week.habits.map((habit, idx) => {
              const done = getHabitDoneCount(week, habit.id);
              const met = done >= habit.goal;
              const missedTwice =
                !readOnlyPreview && hasMissedTwice(week, habit.id, todayIso, week.startDate);
              const prev = prevTitleById.get(habit.id);
              const steppedUp =
                prev && (prev.title !== habit.title || prev.goal < habit.goal);

              return (
                <tr
                  key={habit.id}
                  className={`border-b border-[#e5e1d7] ${
                    idx % 2 === 1 ? 'bg-[var(--color-paper-alt)]' : 'bg-[var(--color-paper)]'
                  }`}
                >
                  <td className="py-1.5 pl-2.5 pr-2 align-middle">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-[13px] font-semibold text-[var(--color-ink)] leading-tight">
                        {habit.title}
                      </span>
                      {steppedUp && (
                        <span
                          className="font-mono text-[10px] text-[var(--color-olive)] whitespace-nowrap"
                          title={`Increased from ${prev.title} (/${prev.goal})`}
                        >
                          ↑
                        </span>
                      )}
                      {missedTwice && !met && (
                        <span className="text-[10px] font-medium text-[var(--color-ochre)] whitespace-nowrap">
                          2 missed
                        </span>
                      )}
                    </div>
                    {habit.rule && (
                      <div className="text-[11px] text-[var(--color-umber)] leading-tight mt-0.5">
                        {habit.rule}
                      </div>
                    )}
                  </td>

                  {days.map((day) => {
                    const key = `${habit.id}_${day.index}`;
                    const checked = Boolean(week.checks?.[key]);
                    const isPopping = recentKey === key;

                    return (
                      <td
                        key={day.iso}
                        className={`py-1 px-0 text-center align-middle ${
                          day.isToday ? 'bg-[var(--color-olive-soft)]/55' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggle(habit.id, day.index, checked)}
                          disabled={!canEdit || readOnlyPreview}
                          aria-label={`${habit.title} on ${day.name} ${day.monthShort} ${day.dayNumber}: ${checked ? 'completed' : 'not completed'}`}
                          aria-pressed={checked}
                          className={`mx-auto w-7 h-7 sm:w-6 sm:h-6 rounded-[4px] border flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)] ${
                            checked
                              ? 'bg-[var(--color-olive)] border-[var(--color-olive)] text-[#faf9f5]'
                              : 'bg-white border-[#8d9185] hover:border-[var(--color-olive)] text-transparent'
                          } ${!canEdit || readOnlyPreview ? 'cursor-default opacity-90' : 'cursor-pointer active:scale-95'} ${
                            isPopping ? 'animate-tick-pop' : ''
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                        </button>
                      </td>
                    );
                  })}

                  <td className="py-1.5 pl-1 pr-2 text-center align-middle font-mono text-xs tabular-nums whitespace-nowrap">
                    <span
                      className={
                        met
                          ? 'text-[var(--color-olive)] font-semibold'
                          : habit.isPenaltyHabit && penaltyShortfall
                          ? 'text-[var(--color-ochre)] font-semibold'
                          : 'text-[var(--color-ink)]'
                      }
                    >
                      {done > 0 ? `${done}/${habit.goal}` : `/${habit.goal}`}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Inline quick Add Habit row */}
      {!readOnlyPreview && canEdit && onQuickAddHabit && week.habits.length < SCHEMA_LIMITS.HABITS_MAX && (
        <div className="no-print px-4 sm:px-5 pt-2.5">
          {addOpen ? (
            <form
              onSubmit={handleQuickAdd}
              className="bg-[var(--color-paper-alt)] border border-[#e5e1d7] rounded-md p-2.5 space-y-2"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_68px] gap-2">
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value.slice(0, SCHEMA_LIMITS.HABIT_TITLE_MAX))}
                  placeholder="Habit (e.g. Water 2L or Pushups 20)"
                  required
                  autoFocus
                  className="px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                />
                <input
                  type="text"
                  value={newRule}
                  onChange={(e) => setNewRule(e.target.value.slice(0, SCHEMA_LIMITS.HABIT_RULE_MAX))}
                  placeholder="2-min rule (e.g. 1 glass)"
                  className="px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-umber)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                />
                <select
                  value={newGoal}
                  onChange={(e) => setNewGoal(Number(e.target.value))}
                  aria-label="Weekly goal"
                  className="px-2 py-1.5 text-xs font-mono bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                    <option key={g} value={g}>
                      /{g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-ink-muted)]">
                  <span>Increase per week:</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newStep}
                    onChange={(e) => setNewStep(Math.max(0, Number(e.target.value) || 0))}
                    className="w-14 px-1.5 py-0.5 text-[11px] font-mono bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAddOpen(false)}
                    className="px-2.5 py-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={addingHabit || !newTitle.trim()}
                    className="px-3 py-1 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
                  >
                    {addingHabit ? 'Adding…' : 'Save habit'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="text-[11px] font-medium text-[var(--color-olive)] hover:underline underline-offset-2"
            >
              + Add habit to {week.title}
            </button>
          )}
        </div>
      )}

      {/* Bottom Weekend Extras, Reminder, Note & Quote */}
      <div className="px-4 sm:px-5 pt-3 pb-4 mt-auto space-y-2.5">
        {week.extras.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-2 border-b border-dashed border-[var(--color-paper-border)]">
            {week.extras.map((ex) => {
              const checked = Boolean(week.extraChecks?.[ex.id]);
              return (
                <button
                  key={ex.id}
                  type="button"
                  disabled={!canEdit || readOnlyPreview}
                  onClick={() => onToggleExtra && onToggleExtra(ex.id, !checked)}
                  aria-pressed={checked}
                  className={`inline-flex items-center gap-2 text-xs font-medium text-[var(--color-ink)] py-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)] ${
                    !canEdit || readOnlyPreview ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-[3px] border flex items-center justify-center shrink-0 transition-colors ${
                      checked
                        ? 'bg-[var(--color-olive)] border-[var(--color-olive)] text-[#faf9f5]'
                        : 'bg-white border-[#8d9185]'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[2.75]" />}
                  </span>
                  <span className={checked ? 'line-through text-[var(--color-ink-muted)]' : ''}>
                    {ex.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {week.reminderLine && (
          <p className="text-[11px] text-[var(--color-ink-muted)] leading-snug pb-2 border-b border-dashed border-[var(--color-paper-border)]">
            {week.reminderLine}
          </p>
        )}

        {penaltyShortfall && (
          <p className="text-[11px] font-medium text-[var(--color-ochre)] leading-snug">
            No junk/noodles slipped below /{penaltyHabit?.goal} this week. Remember the weekly commitment.
          </p>
        )}

        {/* Partner / Encouragement Note */}
        {!readOnlyPreview && (
          <div className="no-print">
            {noteOpen ? (
              <form onSubmit={handleSaveNote} className="space-y-2 pt-1">
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value.slice(0, SCHEMA_LIMITS.PARTNER_NOTE_MAX))}
                  placeholder="Write a short note or encouragement for this week..."
                  rows={2}
                  className="w-full text-xs bg-white border border-[var(--color-paper-border)] rounded-md px-2.5 py-2 text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)]/60 focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-[var(--color-ink-muted)] tabular-nums">
                    {noteDraft.length}/{SCHEMA_LIMITS.PARTNER_NOTE_MAX}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNoteDraft(week.partnerNote || '');
                        setNoteOpen(false);
                      }}
                      className="px-2.5 py-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={savingNote}
                      className="px-3 py-1 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
                    >
                      {savingNote ? 'Saving…' : 'Save note'}
                    </button>
                  </div>
                </div>
              </form>
            ) : week.partnerNote ? (
              <div className="flex items-start justify-between gap-3 bg-[var(--color-olive-soft)]/55 rounded-md px-3 py-2 text-xs">
                <p className="text-[var(--color-ink)] leading-snug">
                  <span className="font-semibold">{week.partnerNoteBy || 'Note'}:</span>{' '}
                  {week.partnerNote}
                </p>
                {canLeaveNote && (
                  <button
                    type="button"
                    onClick={() => {
                      setNoteDraft(week.partnerNote || '');
                      setNoteOpen(true);
                    }}
                    className="text-[11px] font-medium text-[var(--color-olive)] hover:underline shrink-0"
                  >
                    Edit
                  </button>
                )}
              </div>
            ) : (
              canLeaveNote && (
                <button
                  type="button"
                  onClick={() => {
                    setNoteDraft('');
                    setNoteOpen(true);
                  }}
                  className="text-[11px] text-[var(--color-olive)] hover:underline underline-offset-2 font-medium"
                >
                  + Add partner note for this week
                </button>
              )
            )}
          </div>
        )}

        {week.quote && (
          <blockquote className="font-display italic text-[12px] text-center text-[var(--color-ink-muted)] pt-1 leading-relaxed">
            “{week.quote}”
          </blockquote>
        )}
      </div>
    </article>
  );
};
