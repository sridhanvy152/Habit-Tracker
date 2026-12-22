import { X } from 'lucide-react';
import React, { useState } from 'react';
import { SCHEMA_LIMITS, WeekCard } from '../types/habit';

interface AddHabitModalProps {
  weeks: WeekCard[];
  defaultWeekId: string;
  onClose: () => void;
  onSubmit: (
    targetWeeks: WeekCard[],
    habit: { title: string; rule: string; goal: number; stepPerWeek?: number }
  ) => Promise<void>;
}

export const AddHabitModal: React.FC<AddHabitModalProps> = ({
  weeks,
  defaultWeekId,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [rule, setRule] = useState('');
  const [goal, setGoal] = useState(5);
  const [stepPerWeek, setStepPerWeek] = useState(0);
  const [selectedWeekId, setSelectedWeekId] = useState(defaultWeekId);
  const [applyToFuture, setApplyToFuture] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    const startIdx = weeks.findIndex((w) => w.id === selectedWeekId);
    const chosen =
      startIdx >= 0
        ? applyToFuture
          ? weeks.slice(startIdx)
          : [weeks[startIdx]]
        : [weeks[weeks.length - 1]];

    setSaving(true);
    setError(null);
    try {
      await onSubmit(chosen, {
        title: title.trim(),
        rule: rule.trim() || '2-min: start small',
        goal,
        stepPerWeek,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add habit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-habit-title"
    >
      <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[4px] border-t-[var(--color-olive)] rounded-lg w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-paper-border)] flex items-center justify-between gap-4">
          <h2 id="add-habit-title" className="font-display text-xl font-bold text-[var(--color-ink)]">
            Add habit
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add habit dialog"
            className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">Habit name</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, SCHEMA_LIMITS.HABIT_TITLE_MAX))}
              placeholder="e.g. Water 2L, Pushups 20, Journaling"
              required
              autoFocus
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">2-minute rule</span>
            <input
              type="text"
              value={rule}
              onChange={(e) => setRule(e.target.value.slice(0, SCHEMA_LIMITS.HABIT_RULE_MAX))}
              placeholder="e.g. 2-min: drink 1 glass"
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-umber)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Weekly goal</span>
              <select
                value={goal}
                onChange={(e) => setGoal(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((g) => (
                  <option key={g} value={g}>
                    {g} / 7 days
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Increase per week</span>
              <input
                type="number"
                min={0}
                max={100}
                value={stepPerWeek}
                onChange={(e) => setStepPerWeek(Math.max(0, Number(e.target.value) || 0))}
                className="mt-1 w-full px-3 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">Start from week</span>
            <select
              value={selectedWeekId}
              onChange={(e) => setSelectedWeekId(e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
            >
              {weeks.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>

          {weeks.length > 1 && (
            <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={applyToFuture}
                onChange={(e) => setApplyToFuture(e.target.checked)}
                className="mt-0.5 accent-[var(--color-olive)]"
              />
              <span>Also add to later weeks (with optional increasing count)</span>
            </label>
          )}

          {error && <p className="text-xs text-[var(--color-ochre)]">{error}</p>}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !title.trim()}
              className="px-4 py-2 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
            >
              {saving ? 'Adding…' : 'Add habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
