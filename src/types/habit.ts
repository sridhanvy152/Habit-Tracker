import { Timestamp } from 'firebase/firestore';

export type BoardRole = 'owner' | 'partner' | 'viewer';

/** Validation constants mirrored verbatim from firebase-blueprint.json */
export const SCHEMA_LIMITS = {
  ID_MAX: 128,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  DATE_REGEX: /^\d{4}-\d{2}-\d{2}$/,
  BOARD_TITLE_MAX: 80,
  OWNER_NAME_MAX: 60,
  PENALTY_LABEL_MAX: 60,
  SHARE_CODE_MIN: 12,
  SHARE_CODE_MAX: 64,
  WEEK_TITLE_MAX: 40,
  WEEK_NUMBER_MAX: 520,
  HABITS_MAX: 30,
  CHECKS_MAX: 250,
  EXTRAS_MAX: 10,
  REMINDER_MAX: 240,
  QUOTE_MAX: 240,
  PARTNER_NOTE_MAX: 280,
  HABIT_TITLE_MAX: 60,
  HABIT_RULE_MAX: 80,
  EXTRA_LABEL_MAX: 50,
  PHOTO_MAX: 32000,
} as const;

export type GenderOption = 'male' | 'female' | 'non-binary' | 'prefer-not-to-say' | '';

export interface UserProfile {
  name: string;
  dob: string; // YYYY-MM-DD or ''
  gender: GenderOption;
  photo: string; // compressed data URL or https URL or ''
  updatedAt?: Timestamp | null;
}

export interface ProgressionRule {
  /** Base template with `{n}` placeholder, e.g. "8 AM MCQs ({n})" */
  template: string;
  /** Starting numeric value at Week 1 */
  value: number;
  /** Amount added (or subtracted if negative) per step */
  step: number;
  /** Apply step every N weeks (1 = every week, 2 = every other week) */
  everyWeeks: number;
  /** Optional minimum cap (e.g. 2.5 hrs screen time) */
  minValue?: number;
  /** Optional maximum cap */
  maxValue?: number;
  /** Optional rule template update, e.g. "2-min: {r} Qs" */
  ruleTemplate?: string;
  /** Base value for rule if using ruleTemplate */
  ruleValue?: number;
  /** Step for ruleValue */
  ruleStep?: number;
  /** Increase weekly goal by +1 every N weeks (capped at 7) */
  goalEveryWeeks?: number;
  /** Max weekly goal cap */
  goalMax?: number;
}

export interface HabitItem {
  id: string;
  title: string;
  rule: string;
  goal: number; // 1 to 7
  isPenaltyHabit?: boolean;
  progression?: ProgressionRule;
}

export interface WeekendExtra {
  id: string;
  label: string;
}

export interface WeekCard {
  id: string; // Firestore doc id, e.g. "week-1"
  weekNumber: number;
  title: string; // e.g. "WEEK 1"
  startDate: string; // YYYY-MM-DD (Monday)
  habits: HabitItem[];
  checks: Record<string, boolean>; // key: `${habitId}_${dayIndex}` (0=Mon..6=Sun)
  extras: WeekendExtra[];
  extraChecks: Record<string, boolean>; // key: `${extraId}`
  reminderLine: string;
  quote: string;
  partnerNote: string;
  partnerNoteBy: string;
  ownerId: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export interface Board {
  boardId: string;
  title: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar?: string;
  defaultStartDate: string;
  penaltyLabel: string;
  autoProgress: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface BoardSharingConfig {
  code: string;
  defaultRole: 'partner' | 'viewer';
  updatedAt?: Timestamp | null;
}

export interface BoardMember {
  uid: string;
  displayName: string;
  role: BoardRole;
  joinCode?: string;
  joinedAt?: Timestamp | null;
}

export interface UserBoardRef {
  boardId: string;
  title: string;
  role: BoardRole;
  ownerId: string;
  joinedAt?: Timestamp | null;
}

export type AppView = 'spread' | 'single' | 'progress';
