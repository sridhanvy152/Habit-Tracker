import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  buildInitialWeek1,
  buildWeekPayloadFromPrevious,
  DEFAULT_PENALTY_LABEL,
} from '../data/habitTemplates';
import {
  Board,
  BoardMember,
  BoardRole,
  BoardSharingConfig,
  GenderOption,
  HabitItem,
  SCHEMA_LIMITS,
  UserBoardRef,
  UserProfile,
  WeekCard,
  WeekendExtra,
} from '../types/habit';
import { getMondayOfWeek } from '../utils/dates';
import { db, handleFirestoreError, OperationType } from './firebase';

function safeString(input: string | null | undefined, max: number): string {
  return (input ?? '').trim().slice(0, max);
}

function generateId(prefix: string): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${prefix}-${raw}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, SCHEMA_LIMITS.ID_MAX);
}

export function generateShareCode(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return `hc${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function getDisplayName(user: User): string {
  const base = user.displayName || user.email?.split('@')[0] || 'Member';
  return safeString(base, SCHEMA_LIMITS.OWNER_NAME_MAX) || 'Member';
}

function sanitizeHabits(habits: HabitItem[]): HabitItem[] {
  return habits.slice(0, SCHEMA_LIMITS.HABITS_MAX).map((h) => {
    const cleaned: HabitItem = {
      id: (h.id || generateId('h')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48),
      title: safeString(h.title, SCHEMA_LIMITS.HABIT_TITLE_MAX) || 'Habit',
      rule: safeString(h.rule, SCHEMA_LIMITS.HABIT_RULE_MAX),
      goal: Math.max(1, Math.min(7, Math.round(Number(h.goal) || 1))),
    };
    if (h.isPenaltyHabit) cleaned.isPenaltyHabit = true;
    if (h.progression) {
      cleaned.progression = {
        template: safeString(h.progression.template, SCHEMA_LIMITS.HABIT_TITLE_MAX + 8),
        value: Number(h.progression.value) || 0,
        step: Number(h.progression.step) || 0,
        everyWeeks: Math.max(1, Math.min(12, Math.round(Number(h.progression.everyWeeks) || 1))),
      };
      if (typeof h.progression.minValue === 'number') {
        cleaned.progression.minValue = h.progression.minValue;
      }
      if (typeof h.progression.maxValue === 'number') {
        cleaned.progression.maxValue = h.progression.maxValue;
      }
      if (h.progression.ruleTemplate) {
        cleaned.progression.ruleTemplate = safeString(
          h.progression.ruleTemplate,
          SCHEMA_LIMITS.HABIT_RULE_MAX + 8
        );
      }
      if (typeof h.progression.ruleValue === 'number') {
        cleaned.progression.ruleValue = h.progression.ruleValue;
      }
      if (typeof h.progression.ruleStep === 'number') {
        cleaned.progression.ruleStep = h.progression.ruleStep;
      }
      if (typeof h.progression.goalEveryWeeks === 'number') {
        cleaned.progression.goalEveryWeeks = Math.max(1, Math.round(h.progression.goalEveryWeeks));
      }
      if (typeof h.progression.goalMax === 'number') {
        cleaned.progression.goalMax = Math.max(1, Math.min(7, Math.round(h.progression.goalMax)));
      }
    }
    return cleaned;
  });
}

function sanitizeExtras(extras: WeekendExtra[]): WeekendExtra[] {
  return extras.slice(0, SCHEMA_LIMITS.EXTRAS_MAX).map((e) => ({
    id: (e.id || generateId('ex')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48),
    label: safeString(e.label, SCHEMA_LIMITS.EXTRA_LABEL_MAX) || 'Weekly item',
  }));
}

export async function fetchUserBoardRefs(uid: string): Promise<UserBoardRef[]> {
  const path = `users/${uid}/boardRefs`;
  try {
    const q = query(collection(db, path), orderBy('joinedAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserBoardRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function formatProfileBoardTitle(name?: string | null): string {
  const clean = safeString(name, SCHEMA_LIMITS.OWNER_NAME_MAX);
  return clean ? `${clean} Habit Card` : 'Habit Card';
}

export async function createInitialBoard(
  user: User,
  boardTitle?: string,
  startDate = getMondayOfWeek(),
  autoProgress = true,
  penaltyLabel = DEFAULT_PENALTY_LABEL,
  ownerAvatar = ''
): Promise<{ boardId: string; shareCode: string }> {
  const boardId = generateId('board');
  const shareCode = generateShareCode();
  const ownerName = getDisplayName(user);
  const title =
    safeString(boardTitle, SCHEMA_LIMITS.BOARD_TITLE_MAX) ||
    formatProfileBoardTitle(ownerName);
  const cleanPenalty = safeString(penaltyLabel, SCHEMA_LIMITS.PENALTY_LABEL_MAX) || DEFAULT_PENALTY_LABEL;
  const cleanAvatar = (ownerAvatar || '').slice(0, SCHEMA_LIMITS.PHOTO_MAX);

  const boardRef = doc(db, 'boards', boardId);
  const sharingRef = doc(db, 'boards', boardId, 'private', 'sharing');
  const memberRef = doc(db, 'boards', boardId, 'members', user.uid);
  const userRef = doc(db, 'users', user.uid, 'boardRefs', boardId);
  const week1Ref = doc(db, 'boards', boardId, 'weeks', 'week-1');
  const week2Ref = doc(db, 'boards', boardId, 'weeks', 'week-2');

  const week1 = buildInitialWeek1(startDate, user.uid, ownerName, cleanPenalty);
  const week2 = buildWeekPayloadFromPrevious(
    week1,
    2,
    user.uid,
    autoProgress,
    ownerName
  );

  const batch = writeBatch(db);
  batch.set(boardRef, {
    boardId,
    title,
    ownerId: user.uid,
    ownerName,
    ...(cleanAvatar ? { ownerAvatar: cleanAvatar } : {}),
    defaultStartDate: startDate,
    penaltyLabel: cleanPenalty,
    autoProgress,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(sharingRef, {
    code: shareCode,
    defaultRole: 'partner',
    updatedAt: serverTimestamp(),
  });
  batch.set(memberRef, {
    uid: user.uid,
    displayName: ownerName,
    role: 'owner',
    joinedAt: serverTimestamp(),
  });
  batch.set(userRef, {
    boardId,
    title,
    role: 'owner',
    ownerId: user.uid,
    joinedAt: serverTimestamp(),
  });
  batch.set(week1Ref, {
    ...week1,
    habits: sanitizeHabits(week1.habits),
    extras: sanitizeExtras(week1.extras),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(week2Ref, {
    ...week2,
    habits: sanitizeHabits(week2.habits),
    extras: sanitizeExtras(week2.extras),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return { boardId, shareCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `boards/${boardId}`);
  }
}

export async function joinBoardWithCode(
  user: User,
  boardId: string,
  code: string,
  preferredRole: 'partner' | 'viewer' = 'partner'
): Promise<BoardRole> {
  if (!SCHEMA_LIMITS.ID_REGEX.test(boardId) || boardId.length > SCHEMA_LIMITS.ID_MAX) {
    throw new Error('Invalid board link.');
  }
  const cleanCode = code.trim().slice(0, SCHEMA_LIMITS.SHARE_CODE_MAX);
  const displayName = getDisplayName(user);
  const memberPath = `boards/${boardId}/members/${user.uid}`;
  const memberDocRef = doc(db, 'boards', boardId, 'members', user.uid);

  // Check if already a member
  try {
    const existingMember = await getDoc(memberDocRef);
    if (existingMember.exists()) {
      const role = (existingMember.data() as BoardMember).role;
      // Ensure boardRef exists in user's private list
      const boardSnap = await getDoc(doc(db, 'boards', boardId));
      if (boardSnap.exists()) {
        const boardData = boardSnap.data() as Board;
        await setDoc(doc(db, 'users', user.uid, 'boardRefs', boardId), {
          boardId,
          title: safeString(boardData.title, SCHEMA_LIMITS.BOARD_TITLE_MAX) || 'Shared Habit Card',
          role,
          ownerId: boardData.ownerId,
          joinedAt: serverTimestamp(),
        });
      }
      return role;
    }
  } catch {
    // Proceed to join if doc check threw before membership existed
  }

  // Try preferred role first; if the owner set defaultRole differently, try the alternate role
  const rolesToTry: Array<'partner' | 'viewer'> =
    preferredRole === 'partner' ? ['partner', 'viewer'] : ['viewer', 'partner'];

  let joinedRole: 'partner' | 'viewer' | null = null;
  let lastError: unknown = null;

  for (const role of rolesToTry) {
    try {
      await setDoc(memberDocRef, {
        uid: user.uid,
        displayName,
        role,
        joinCode: cleanCode,
        joinedAt: serverTimestamp(),
      });
      joinedRole = role;
      break;
    } catch (error) {
      lastError = error;
    }
  }

  if (!joinedRole) {
    handleFirestoreError(lastError, OperationType.CREATE, memberPath);
  }

  // Now that membership exists, fetch board title & ownerId and store the user boardRef
  try {
    const boardSnap = await getDoc(doc(db, 'boards', boardId));
    if (!boardSnap.exists()) {
      throw new Error('This shared habit board no longer exists.');
    }
    const boardData = boardSnap.data() as Board;
    await setDoc(doc(db, 'users', user.uid, 'boardRefs', boardId), {
      boardId,
      title: safeString(boardData.title, SCHEMA_LIMITS.BOARD_TITLE_MAX) || 'Shared Habit Card',
      role: joinedRole,
      ownerId: boardData.ownerId,
      joinedAt: serverTimestamp(),
    });
    return joinedRole;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}/boardRefs/${boardId}`);
  }
}

export async function toggleHabitCheck(
  boardId: string,
  weekId: string,
  habitId: string,
  dayIndex: number,
  nextValue: boolean,
  actorName: string
): Promise<void> {
  const path = `boards/${boardId}/weeks/${weekId}`;
  const checkKey = `${habitId}_${dayIndex}`;
  try {
    await updateDoc(doc(db, path), {
      [`checks.${checkKey}`]: nextValue,
      updatedBy: safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleExtraCheck(
  boardId: string,
  weekId: string,
  extraId: string,
  nextValue: boolean,
  actorName: string
): Promise<void> {
  const path = `boards/${boardId}/weeks/${weekId}`;
  try {
    await updateDoc(doc(db, path), {
      [`extraChecks.${extraId}`]: nextValue,
      updatedBy: safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function savePartnerNote(
  boardId: string,
  weekId: string,
  note: string,
  actorName: string
): Promise<void> {
  const path = `boards/${boardId}/weeks/${weekId}`;
  const cleanName = safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX);
  try {
    await updateDoc(doc(db, path), {
      partnerNote: safeString(note, SCHEMA_LIMITS.PARTNER_NOTE_MAX),
      partnerNoteBy: note.trim() ? cleanName : '',
      updatedBy: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addNextWeekCard(
  boardId: string,
  ownerId: string,
  previousWeek: WeekCard,
  autoIncrease: boolean,
  actorName: string,
  customStartDate?: string
): Promise<string> {
  const nextNumber = previousWeek.weekNumber + 1;
  const weekId = `week-${nextNumber}-${Math.random().toString(36).slice(2, 6)}`;
  const payload = buildWeekPayloadFromPrevious(
    previousWeek,
    nextNumber,
    ownerId,
    autoIncrease,
    safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX),
    customStartDate
  );

  const path = `boards/${boardId}/weeks/${weekId}`;
  try {
    await setDoc(doc(db, path), {
      ...payload,
      habits: sanitizeHabits(payload.habits),
      extras: sanitizeExtras(payload.extras),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return weekId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateWeekCardStructure(
  boardId: string,
  weekId: string,
  patch: {
    title: string;
    startDate: string;
    habits: HabitItem[];
    extras: WeekendExtra[];
    reminderLine: string;
    quote: string;
  },
  actorName: string
): Promise<void> {
  const path = `boards/${boardId}/weeks/${weekId}`;
  try {
    await updateDoc(doc(db, path), {
      title: safeString(patch.title, SCHEMA_LIMITS.WEEK_TITLE_MAX) || 'WEEK',
      startDate: patch.startDate,
      habits: sanitizeHabits(patch.habits),
      extras: sanitizeExtras(patch.extras),
      reminderLine: safeString(patch.reminderLine, SCHEMA_LIMITS.REMINDER_MAX),
      quote: safeString(patch.quote, SCHEMA_LIMITS.QUOTE_MAX),
      updatedBy: safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addHabitToWeekCard(
  boardId: string,
  week: WeekCard,
  newHabit: { title: string; rule: string; goal: number; stepPerWeek?: number },
  actorName: string
): Promise<void> {
  if (week.habits.length >= SCHEMA_LIMITS.HABITS_MAX) {
    throw new Error(`Maximum of ${SCHEMA_LIMITS.HABITS_MAX} habits per weekly card.`);
  }
  const cleanTitle = safeString(newHabit.title, SCHEMA_LIMITS.HABIT_TITLE_MAX);
  if (!cleanTitle) throw new Error('Please enter a habit name.');

  const id = `h-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  const item: HabitItem = {
    id,
    title: cleanTitle,
    rule: safeString(newHabit.rule, SCHEMA_LIMITS.HABIT_RULE_MAX) || '2-min: start small',
    goal: Math.max(1, Math.min(7, Math.round(newHabit.goal || 5))),
  };
  const step = Number(newHabit.stepPerWeek) || 0;
  if (step > 0) {
    const match = cleanTitle.match(/(\d+(?:\.\d+)?)/);
    if (match) {
      const startVal = Number(match[1]);
      item.progression = {
        template: cleanTitle.replace(match[1], '{n}'),
        value: startVal,
        step,
        everyWeeks: 1,
      };
    } else {
      item.progression = {
        template: cleanTitle,
        value: 1,
        step: 0,
        everyWeeks: 2,
        goalEveryWeeks: 2,
        goalMax: 7,
      };
    }
  }

  const path = `boards/${boardId}/weeks/${week.id}`;
  try {
    await updateDoc(doc(db, path), {
      habits: sanitizeHabits([...week.habits, item]),
      updatedBy: safeString(actorName, SCHEMA_LIMITS.OWNER_NAME_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWeekCard(boardId: string, weekId: string): Promise<void> {
  const path = `boards/${boardId}/weeks/${weekId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchSharingConfig(boardId: string): Promise<BoardSharingConfig | null> {
  const path = `boards/${boardId}/private/sharing`;
  try {
    const snap = await getDoc(doc(db, path));
    return snap.exists() ? (snap.data() as BoardSharingConfig) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateSharingConfig(
  boardId: string,
  defaultRole: 'partner' | 'viewer',
  rotateCode = false,
  currentCode?: string
): Promise<BoardSharingConfig> {
  const path = `boards/${boardId}/private/sharing`;
  const code = rotateCode || !currentCode ? generateShareCode() : currentCode;
  try {
    await updateDoc(doc(db, path), {
      code,
      defaultRole,
      updatedAt: serverTimestamp(),
    });
    return { code, defaultRole };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBoardSettings(
  boardId: string,
  ownerUid: string,
  patch: {
    title: string;
    penaltyLabel: string;
    autoProgress: boolean;
  }
): Promise<void> {
  const path = `boards/${boardId}`;
  const cleanTitle = safeString(patch.title, SCHEMA_LIMITS.BOARD_TITLE_MAX) || 'Our Habit Card';
  const cleanPenalty = safeString(patch.penaltyLabel, SCHEMA_LIMITS.PENALTY_LABEL_MAX);
  try {
    await updateDoc(doc(db, path), {
      title: cleanTitle,
      penaltyLabel: cleanPenalty,
      autoProgress: patch.autoProgress,
      updatedAt: serverTimestamp(),
    });
    // Keep owner's boardRef title in sync
    await updateDoc(doc(db, 'users', ownerUid, 'boardRefs', boardId), {
      title: cleanTitle,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateMemberRole(
  boardId: string,
  memberUid: string,
  role: 'partner' | 'viewer'
): Promise<void> {
  const path = `boards/${boardId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, path), { role });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeBoardMember(boardId: string, memberUid: string): Promise<void> {
  const path = `boards/${boardId}/members/${memberUid}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function removeOwnBoardRef(uid: string, boardId: string): Promise<void> {
  const path = `users/${uid}/boardRefs/${boardId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}/private/profile`;
  try {
    const snap = await getDoc(doc(db, path));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  profile: {
    name: string;
    dob: string;
    gender: GenderOption;
    photo: string;
  },
  ownedBoardIds: string[]
): Promise<UserProfile> {
  const cleanName = safeString(profile.name, SCHEMA_LIMITS.OWNER_NAME_MAX);
  const cleanDob = SCHEMA_LIMITS.DATE_REGEX.test(profile.dob) ? profile.dob : '';
  const cleanPhoto = (profile.photo || '').slice(0, SCHEMA_LIMITS.PHOTO_MAX);
  const path = `users/${uid}/private/profile`;
  const pipedTitle = formatProfileBoardTitle(cleanName);

  const payload = {
    name: cleanName,
    dob: cleanDob,
    gender: profile.gender,
    photo: cleanPhoto,
    updatedAt: serverTimestamp(),
  };

  try {
    const existing = await getDoc(doc(db, path));
    if (existing.exists()) {
      await updateDoc(doc(db, path), payload);
    } else {
      await setDoc(doc(db, path), payload);
    }

    // Sync profile name, avatar, and "{Name} Habit Card" title to boards owned by this user
    for (const boardId of ownedBoardIds) {
      await updateDoc(doc(db, 'boards', boardId), {
        title: pipedTitle,
        ownerName: cleanName,
        ownerAvatar: cleanPhoto,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', uid, 'boardRefs', boardId), {
        title: pipedTitle,
      });
    }

    return {
      name: cleanName,
      dob: cleanDob,
      gender: profile.gender,
      photo: cleanPhoto,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function buildShareUrl(
  boardId: string,
  code: string,
  defaultRole: 'partner' | 'viewer'
): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const params = new URLSearchParams({
    board: boardId,
    code,
    r: defaultRole,
  });
  return `${base}?${params.toString()}`;
}
