import React from 'react';
import { buildInitialWeek1, buildWeekPayloadFromPrevious } from '../data/habitTemplates';
import { WeekCard } from '../types/habit';
import { getMondayOfWeek } from '../utils/dates';
import { HabitCardView } from './HabitCardView';

interface LandingPreviewProps {
  onSignIn: () => void;
  signingIn: boolean;
  isInviteLink: boolean;
  error: string | null;
}

export const LandingPreview: React.FC<LandingPreviewProps> = ({
  onSignIn,
  signingIn,
  isInviteLink,
  error,
}) => {
  const start = getMondayOfWeek();
  const sampleWeek1Base = buildInitialWeek1(start, 'preview', 'Preview');
  const sampleWeek1: WeekCard = {
    ...sampleWeek1Base,
    id: 'preview-1',
    checks: {
      'make-bed_0': true,
      'make-bed_1': true,
      'am-mcqs_0': true,
      'breakfast_0': true,
      'breakfast_1': true,
      'greeting-text_0': true,
      'lunch_0': true,
      'pg-notes_0': true,
      'dance_0': true,
      'pm-mcqs_0': true,
      'dinner_0': true,
      'boil-eggs_0': true,
      'screen-limit_0': true,
    },
    extraChecks: { 'call-home': false },
  };
  const sampleWeek2Base = buildWeekPayloadFromPrevious(
    sampleWeek1,
    2,
    'preview',
    true,
    'Preview'
  );
  const sampleWeek2: WeekCard = {
    ...sampleWeek2Base,
    id: 'preview-2',
  };

  return (
    <div className="min-h-screen bg-[var(--color-desk)] text-[var(--color-ink)]">
      {/* Clean 3-zone header contract */}
      <header className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-8 border-b border-[var(--color-paper-border)]">
        <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
          Habit Card
        </span>
        <nav className="hidden md:flex items-center gap-6 text-sm text-[var(--color-ink-muted)]">
          <a href="#preview" className="hover:text-[var(--color-ink)] transition-colors whitespace-nowrap shrink-0">
            Weekly Spread
          </a>
          <a href="#how" className="hover:text-[var(--color-ink)] transition-colors whitespace-nowrap shrink-0">
            How It Works
          </a>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)]"
        >
          {signingIn ? 'Signing in…' : 'Sign in with Google'}
        </button>
      </header>

      <main className="max-w-7xl mx-auto px-5 sm:px-8 py-10 sm:py-12">
        <section className="max-w-2xl mb-8">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[var(--color-ink)] leading-[1.15] [text-wrap:balance]">
            {isInviteLink
              ? 'You were invited to a shared Habit Card'
              : 'Your weekly habit card, now live and shared'}
          </h1>
          <p className="mt-3 text-[15px] text-[var(--color-ink-muted)] leading-relaxed">
            {isInviteLink
              ? 'Sign in with Google to join the live board, check off habits in real time, and leave weekly notes together.'
              : 'Keep the exact simplicity of a printed weekly card with real dates, increasing targets every week, and instant cloud sync with your partner.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={onSignIn}
              disabled={signingIn}
              className="px-5 py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)]"
            >
              {signingIn
                ? 'Connecting…'
                : isInviteLink
                ? 'Join shared board with Google'
                : 'Start your shared card'}
            </button>
            <span className="text-xs text-[var(--color-ink-muted)]">
              Synced live via Firebase · Printable two-up layout
            </span>
          </div>

          {error && (
            <p className="mt-4 text-sm text-[var(--color-ochre)]" role="alert">
              {error}
            </p>
          )}
        </section>

        {/* Live-styled read-only two-up spread preview */}
        <section id="preview" className="relative">
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 xl:gap-10 items-stretch relative">
            <div className="hidden xl:block absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#c2bdb1] pointer-events-none" aria-hidden="true" />
            <HabitCardView
              week={sampleWeek1}
              canEdit={false}
              canLeaveNote={false}
              readOnlyPreview
            />
            <HabitCardView
              week={sampleWeek2}
              previousWeek={sampleWeek1}
              canEdit={false}
              canLeaveNote={false}
              readOnlyPreview
            />
          </div>
        </section>

        <section
          id="how"
          className="mt-12 pt-8 border-t border-[var(--color-paper-border)] grid grid-cols-1 md:grid-cols-3 gap-8 text-sm"
        >
          <div>
            <h2 className="font-semibold text-[var(--color-ink)] mb-1">
              01. Real dates &amp; never miss twice
            </h2>
            <p className="text-[var(--color-ink-muted)] leading-relaxed">
              Every column maps to its actual calendar date. Two missed days in a row surface a gentle reminder so streaks stay recoverable.
            </p>
          </div>
          <div>
            <h2 className="font-semibold text-[var(--color-ink)] mb-1">
              02. Progressive targets each week
            </h2>
            <p className="text-[var(--color-ink-muted)] leading-relaxed">
              MCQs, ropes, reading minutes, and dance time step up automatically when you add a new week—and every rule stays editable.
            </p>
          </div>
          <div>
            <h2 className="font-semibold text-[var(--color-ink)] mb-1">
              03. One live link for your partner
            </h2>
            <p className="text-[var(--color-ink-muted)] leading-relaxed">
              Copy a private share link so your wife can follow progress in real time, tick items together, or leave weekly encouragement notes.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
