import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import {
  HabitItem,
  SCHEMA_LIMITS,
  WeekCard,
  WeekendExtra,
} from '../types/habit';

interface WeekEditorModalProps {
  week: WeekCard;
  onClose: () => void;
  onSave: (patch: {
    title: string;
    startDate: string;
    habits: HabitItem[];
    extras: WeekendExtra[];
    reminderLine: string;
    quote: string;
  }) => Promise<void>;
}

export const WeekEditorModal: React.FC<WeekEditorModalProps> = ({
  week,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState(week.title);
  const [startDate, setStartDate] = useState(week.startDate);
  const [habits, setHabits] = useState<HabitItem[]>(
    week.habits.map((h) => ({
      ...h,
      progression: h.progression ? { ...h.progression } : undefined,
    }))
  );
  const [extras, setExtras] = useState<WeekendExtra[]>(
    week.extras.map((e) => ({ ...e }))
  );
  const [reminderLine, setReminderLine] = useState(week.reminderLine);
  const [quote, setQuote] = useState(week.quote);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateHabit = (idx: number, patch: Partial<HabitItem>) => {
    setHabits((prev) => prev.map((h, i) => (i === idx ? { ...h, ...patch } : h)));
  };

  const moveHabit = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= habits.length) return;
    setHabits((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const addHabit = () => {
    if (habits.length >= SCHEMA_LIMITS.HABITS_MAX) return;
    const id = `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setHabits((prev) => [
      ...prev,
      { id, title: 'New habit', rule: '2-min: start small', goal: 5 },
    ]);
  };

  const addExtra = () => {
    if (extras.length >= SCHEMA_LIMITS.EXTRAS_MAX) return;
    const id = `ex-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    setExtras((prev) => [...prev, { id, label: 'Weekend check-in' }]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!SCHEMA_LIMITS.DATE_REGEX.test(startDate)) {
      setError('Please pick a valid start date.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        title: title.trim() || `WEEK ${week.weekNumber}`,
        startDate,
        habits,
        extras: extras.filter((x) => x.label.trim().length > 0),
        reminderLine,
        quote,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-week-title"
    >
      <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-paper-border)] flex items-center justify-between gap-4">
          <div>
            <h2 id="edit-week-title" className="font-display text-xl font-bold text-[var(--color-ink)]">
              Edit {week.title}
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
              Customize dates, habits, weekly goals, and reminders for this card.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Card title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, SCHEMA_LIMITS.WEEK_TITLE_MAX))}
                required
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Start date (Monday)</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] font-mono focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Habits ({habits.length}/{SCHEMA_LIMITS.HABITS_MAX})
              </span>
              <button
                type="button"
                onClick={addHabit}
                disabled={habits.length >= SCHEMA_LIMITS.HABITS_MAX}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-olive)] hover:underline disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add habit
              </button>
            </div>

            <div className="space-y-2">
              {habits.map((h, idx) => (
                <div
                  key={h.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_72px_auto] gap-2 items-center bg-[var(--color-paper-alt)] border border-[#e5e1d7] rounded-md p-2"
                >
                  <input
                    type="text"
                    value={h.title}
                    onChange={(e) => updateHabit(idx, { title: e.target.value.slice(0, SCHEMA_LIMITS.HABIT_TITLE_MAX) })}
                    placeholder="Habit name"
                    aria-label={`Habit ${idx + 1} name`}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                  />
                  <input
                    type="text"
                    value={h.rule}
                    onChange={(e) => updateHabit(idx, { rule: e.target.value.slice(0, SCHEMA_LIMITS.HABIT_RULE_MAX) })}
                    placeholder="2-min rule"
                    aria-label={`Habit ${idx + 1} 2-minute rule`}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-umber)]"
                  />
                  <select
                    value={h.goal}
                    onChange={(e) => updateHabit(idx, { goal: Number(e.target.value) })}
                    aria-label={`Habit ${idx + 1} weekly goal`}
                    className="px-2 py-1.5 text-xs font-mono bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                      <option key={g} value={g}>
                        /{g}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveHabit(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move up"
                      className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveHabit(idx, 1)}
                      disabled={idx === habits.length - 1}
                      aria-label="Move down"
                      className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setHabits((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove ${h.title}`}
                      className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ochre)]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[var(--color-ink)]">
                Weekend / weekly items ({extras.length}/{SCHEMA_LIMITS.EXTRAS_MAX})
              </span>
              <button
                type="button"
                onClick={addExtra}
                disabled={extras.length >= SCHEMA_LIMITS.EXTRAS_MAX}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-olive)] hover:underline disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                Add item
              </button>
            </div>
            <div className="space-y-2">
              {extras.map((ex, idx) => (
                <div key={ex.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={ex.label}
                    onChange={(e) =>
                      setExtras((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, label: e.target.value.slice(0, SCHEMA_LIMITS.EXTRA_LABEL_MAX) }
                            : item
                        )
                      )
                    }
                    className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setExtras((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove item"
                    className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ochre)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Reminder line</span>
              <textarea
                rows={2}
                value={reminderLine}
                onChange={(e) => setReminderLine(e.target.value.slice(0, SCHEMA_LIMITS.REMINDER_MAX))}
                className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Footer quote</span>
              <textarea
                rows={2}
                value={quote}
                onChange={(e) => setQuote(e.target.value.slice(0, SCHEMA_LIMITS.QUOTE_MAX))}
                className="mt-1 w-full px-3 py-2 text-xs bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
              />
            </label>
          </div>

          {error && <p className="text-xs text-[var(--color-ochre)]">{error}</p>}

          <div className="pt-3 border-t border-[var(--color-paper-border)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
