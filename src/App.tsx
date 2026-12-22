import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Plus,
  Printer,
  Share2,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddHabitModal } from './components/AddHabitModal';
import { AvatarBadge } from './components/AvatarBadge';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HabitCardView } from './components/HabitCardView';
import { LandingPreview } from './components/LandingPreview';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProfileModal } from './components/ProfileModal';
import { ProgressOverview } from './components/ProgressOverview';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ShareModal } from './components/ShareModal';
import { WeekEditorModal } from './components/WeekEditorModal';
import {
  auth,
  db,
  getFriendlyErrorMessage,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './lib/firebase';
import {
  addHabitToWeekCard,
  addNextWeekCard,
  createInitialBoard,
  deleteWeekCard,
  fetchUserBoardRefs,
  fetchUserProfile,
  formatProfileBoardTitle,
  joinBoardWithCode,
  savePartnerNote,
  saveUserProfile,
  toggleExtraCheck,
  toggleHabitCheck,
  updateWeekCardStructure,
} from './lib/habitService';
import {
  AppView,
  Board,
  BoardMember,
  BoardRole,
  GenderOption,
  HabitItem,
  UserBoardRef,
  UserProfile,
  WeekCard,
  WeekendExtra,
} from './types/habit';
import { getMondayOfWeek } from './utils/dates';

interface InviteParams {
  boardId: string;
  code: string;
  role: 'partner' | 'viewer';
}

function readInitialUrlParams(): { boardId: string | null; invite: InviteParams | null } {
  const params = new URLSearchParams(window.location.search);
  const boardId = params.get('board');
  const code = params.get('code');
  const r = params.get('r') === 'viewer' ? 'viewer' : 'partner';
  if (boardId && code) {
    return { boardId, invite: { boardId, code, role: r } };
  }
  return { boardId, invite: null };
}

function HabitTrackerApp() {
  const initialUrl = useMemo(() => readInitialUrlParams(), []);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const [boardRefs, setBoardRefs] = useState<UserBoardRef[]>([]);
  const [loadingRefs, setLoadingRefs] = useState(false);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(initialUrl.boardId);

  const [board, setBoard] = useState<Board | null>(null);
  const [members, setMembers] = useState<BoardMember[]>([]);
  const [weeks, setWeeks] = useState<WeekCard[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  const [view, setView] = useState<AppView>('spread');
  const [spreadStartIdx, setSpreadStartIdx] = useState(0);
  const [focusedWeekId, setFocusedWeekId] = useState<string | null>(null);

  const [editingWeek, setEditingWeek] = useState<WeekCard | null>(null);
  const [addHabitOpen, setAddHabitOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [addingWeek, setAddingWeek] = useState(false);
  const [joiningInvite, setJoiningInvite] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // New-board setup state
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newBoardStart, setNewBoardStart] = useState(getMondayOfWeek());
  const [newBoardAutoProgress, setNewBoardAutoProgress] = useState(true);
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [checkingVerify, setCheckingVerify] = useState(false);

  const handledInviteRef = useRef(false);

  // Phone-OTP users are verified via phone_number; Email/Google users via email_verified
  const isAccountVerified = Boolean(user && (user.emailVerified || user.phoneNumber));

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Test Firestore connection once on mount
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user's board refs & handle invite link joining
  useEffect(() => {
    if (!authReady || !user || !isAccountVerified) {
      setBoardRefs([]);
      setBoard(null);
      setMembers([]);
      setWeeks([]);
      return;
    }

    let cancelled = false;

    const bootstrap = async () => {
      setLoadingRefs(true);
      setBannerError(null);
      try {
        // Join invite link if present
        if (initialUrl.invite && !handledInviteRef.current) {
          handledInviteRef.current = true;
          setJoiningInvite(true);
          try {
            const joinedRole = await joinBoardWithCode(
              user,
              initialUrl.invite.boardId,
              initialUrl.invite.code,
              initialUrl.invite.role
            );
            if (!cancelled) {
              setActiveBoardId(initialUrl.invite.boardId);
              showToast(`Joined shared board as ${joinedRole}.`);
              const cleanUrl = `${window.location.pathname}?board=${encodeURIComponent(
                initialUrl.invite.boardId
              )}`;
              window.history.replaceState({}, '', cleanUrl);
            }
          } catch (err) {
            if (!cancelled) {
              setBannerError(getFriendlyErrorMessage(err));
            }
          } finally {
            if (!cancelled) setJoiningInvite(false);
          }
        }

        const [refs, prof] = await Promise.all([
          fetchUserBoardRefs(user.uid),
          fetchUserProfile(user.uid),
        ]);
        if (cancelled) return;
        setBoardRefs(refs);
        setUserProfile(prof);
        const fallbackName = prof?.name || user.displayName || user.email?.split('@')[0] || '';
        setNewBoardTitle((prev) => prev || formatProfileBoardTitle(fallbackName));

        setActiveBoardId((current) => {
          if (current && refs.some((r) => r.boardId === current)) return current;
          if (current && initialUrl.invite?.boardId === current) return current;
          return refs[0]?.boardId ?? null;
        });
      } catch (err) {
        if (!cancelled) {
          setBannerError(getFriendlyErrorMessage(err));
        }
      } finally {
        if (!cancelled) setLoadingRefs(false);
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, isAccountVerified, initialUrl.invite, showToast]);

  // Real-time listeners for active board, members, and weeks
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || !isAccountVerified || !activeBoardId) {
      setBoard(null);
      setMembers([]);
      setWeeks([]);
      return;
    }

    setLoadingBoard(true);
    let boardLoaded = false;
    let weeksLoaded = false;
    const markDone = () => {
      if (boardLoaded && weeksLoaded) setLoadingBoard(false);
    };

    const boardPath = `boards/${activeBoardId}`;
    const unsubBoard = onSnapshot(
      doc(db, boardPath),
      (snap) => {
        setBoard(snap.exists() ? (snap.data() as Board) : null);
        boardLoaded = true;
        markDone();
      },
      (error) => {
        setLoadingBoard(false);
        setBannerError(getFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.GET, boardPath);
      }
    );

    const membersPath = `boards/${activeBoardId}/members`;
    const membersQuery = query(collection(db, membersPath), limit(20));
    const unsubMembers = onSnapshot(
      membersQuery,
      (snap) => {
        setMembers(snap.docs.map((d) => d.data() as BoardMember));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, membersPath);
      }
    );

    const weeksPath = `boards/${activeBoardId}/weeks`;
    const weeksQuery = query(
      collection(db, weeksPath),
      orderBy('weekNumber', 'asc'),
      limit(52)
    );
    const unsubWeeks = onSnapshot(
      weeksQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WeekCard, 'id'>),
        }));
        setWeeks(list);
        weeksLoaded = true;
        markDone();
      },
      (error) => {
        setLoadingBoard(false);
        setBannerError(getFriendlyErrorMessage(error));
        handleFirestoreError(error, OperationType.LIST, weeksPath);
      }
    );

    return () => {
      unsubBoard();
      unsubMembers();
      unsubWeeks();
    };
  }, [authReady, uid, isAccountVerified, activeBoardId]);

  // Keep focused week & spread index valid when weeks update
  useEffect(() => {
    if (weeks.length === 0) return;
    setFocusedWeekId((prev) =>
      prev && weeks.some((w) => w.id === prev) ? prev : weeks[weeks.length - 1].id
    );
    setSpreadStartIdx((prev) => {
      const maxStart = Math.max(0, weeks.length - 2);
      return Math.min(prev, maxStart);
    });
  }, [weeks]);

  const myRole: BoardRole = useMemo(() => {
    if (!user) return 'viewer';
    const member = members.find((m) => m.uid === user.uid);
    if (member) return member.role;
    if (board?.ownerId === user.uid) return 'owner';
    return 'viewer';
  }, [members, user, board]);

  const canEdit = myRole === 'owner' || myRole === 'partner';
  const myDisplayName =
    userProfile?.name || user?.displayName || user?.email?.split('@')[0] || 'Member';
  const actorName = myDisplayName;

  // Owner photo & piped "{Name} Habit Card" display title
  const cardOwnerName =
    (board && user && board.ownerId === user.uid ? userProfile?.name : undefined) ||
    board?.ownerName ||
    myDisplayName;
  const cardOwnerAvatar =
    (board && user && board.ownerId === user.uid ? userProfile?.photo : undefined) ||
    board?.ownerAvatar ||
    (board?.ownerId === user?.uid ? user?.photoURL || '' : '');
  const displayBoardTitle =
    board?.title && board.title !== 'Our Habit Card'
      ? board.title
      : formatProfileBoardTitle(cardOwnerName);

  const handleSaveProfile = async (next: {
    name: string;
    dob: string;
    gender: GenderOption;
    photo: string;
  }) => {
    if (!user) return;
    const ownedIds = boardRefs
      .filter((r) => r.role === 'owner' || r.ownerId === user.uid)
      .map((r) => r.boardId);
    if (board && board.ownerId === user.uid && !ownedIds.includes(board.boardId)) {
      ownedIds.push(board.boardId);
    }
    const saved = await saveUserProfile(user.uid, next, ownedIds);
    setUserProfile(saved);
    setNewBoardTitle(formatProfileBoardTitle(saved.name));
    try {
      await updateProfile(user, { displayName: saved.name });
    } catch {
      // non-fatal
    }
    if (ownedIds.length > 0) {
      const updatedTitle = formatProfileBoardTitle(saved.name);
      setBoardRefs((prev) =>
        prev.map((r) => (ownedIds.includes(r.boardId) ? { ...r, title: updatedTitle } : r))
      );
    }
    showToast('Profile saved.');
  };

  const handleSignIn = async () => {
    setSigningIn(true);
    setBannerError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveBoardId(null);
    setUserProfile(null);
  };

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || creatingBoard) return;
    setCreatingBoard(true);
    setBannerError(null);
    try {
      const { boardId } = await createInitialBoard(
        user,
        newBoardTitle || formatProfileBoardTitle(myDisplayName),
        newBoardStart,
        newBoardAutoProgress,
        undefined,
        userProfile?.photo || ''
      );
      const refs = await fetchUserBoardRefs(user.uid);
      setBoardRefs(refs);
      setActiveBoardId(boardId);
      setSpreadStartIdx(0);
      showToast('Created your Habit Card with Weeks 1 & 2.');
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    } finally {
      setCreatingBoard(false);
    }
  };

  const handleAddNextWeek = async () => {
    if (!board || !canEdit || weeks.length === 0 || addingWeek) return;
    setAddingWeek(true);
    setBannerError(null);
    try {
      const lastWeek = weeks[weeks.length - 1];
      const newId = await addNextWeekCard(
        board.boardId,
        board.ownerId,
        lastWeek,
        board.autoProgress,
        actorName
      );
      const nextSpreadStart = Math.max(0, weeks.length - 1);
      setSpreadStartIdx(nextSpreadStart);
      setFocusedWeekId(newId);
      showToast(
        board.autoProgress
          ? `Added Week ${lastWeek.weekNumber + 1} with increased targets.`
          : `Added Week ${lastWeek.weekNumber + 1}.`
      );
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    } finally {
      setAddingWeek(false);
    }
  };

  const handleToggleCheck = async (
    weekId: string,
    habitId: string,
    dayIndex: number,
    nextValue: boolean
  ) => {
    if (!board || !canEdit) return;
    try {
      await toggleHabitCheck(board.boardId, weekId, habitId, dayIndex, nextValue, actorName);
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    }
  };

  const handleToggleExtra = async (
    weekId: string,
    extraId: string,
    nextValue: boolean
  ) => {
    if (!board || !canEdit) return;
    try {
      await toggleExtraCheck(board.boardId, weekId, extraId, nextValue, actorName);
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    }
  };

  const handleSaveNote = async (weekId: string, note: string) => {
    if (!board) return;
    try {
      await savePartnerNote(board.boardId, weekId, note, actorName);
      showToast('Note saved.');
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
      throw err;
    }
  };

  const handleSaveWeekStructure = async (patch: {
    title: string;
    startDate: string;
    habits: HabitItem[];
    extras: WeekendExtra[];
    reminderLine: string;
    quote: string;
  }) => {
    if (!board || !editingWeek) return;
    await updateWeekCardStructure(board.boardId, editingWeek.id, patch, actorName);
    showToast(`Saved ${patch.title}.`);
  };

  const handleDeleteWeek = async (week: WeekCard) => {
    if (!board || myRole !== 'owner' || weeks.length <= 1) return;
    try {
      await deleteWeekCard(board.boardId, week.id);
      showToast(`Removed ${week.title}.`);
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    }
  };

  const handleQuickAddHabit = async (
    week: WeekCard,
    newHabit: { title: string; rule: string; goal: number; stepPerWeek?: number }
  ) => {
    if (!board || !canEdit) return;
    try {
      await addHabitToWeekCard(board.boardId, week, newHabit, actorName);
      showToast(`Added "${newHabit.title}" to ${week.title}.`);
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
      throw err;
    }
  };

  const handleAddHabitAcrossWeeks = async (
    targetWeeks: WeekCard[],
    newHabit: { title: string; rule: string; goal: number; stepPerWeek?: number }
  ) => {
    if (!board || !canEdit || targetWeeks.length === 0) return;
    const step = Number(newHabit.stepPerWeek) || 0;
    const baseMatch = newHabit.title.match(/(\d+(?:\.\d+)?)/);
    for (let i = 0; i < targetWeeks.length; i++) {
      const w = targetWeeks[i];
      let weekTitle = newHabit.title;
      if (step > 0 && baseMatch && i > 0) {
        const nextVal = Math.round((Number(baseMatch[1]) + step * i) * 10) / 10;
        weekTitle = newHabit.title.replace(baseMatch[1], String(nextVal));
      }
      await addHabitToWeekCard(
        board.boardId,
        w,
        { ...newHabit, title: weekTitle },
        actorName
      );
    }
    showToast(
      targetWeeks.length === 1
        ? `Added "${newHabit.title}" to ${targetWeeks[0].title}.`
        : `Added "${newHabit.title}" to ${targetWeeks.length} weeks.`
    );
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    setCheckingVerify(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        setUser({ ...auth.currentUser } as User);
        window.location.reload();
      } else {
        setBannerError('Email is not verified yet. Open the verification email we sent and click the link.');
      }
    } finally {
      setCheckingVerify(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email sent.');
    } catch (err) {
      setBannerError(getFriendlyErrorMessage(err));
    }
  };

  // Auth loading state
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[var(--color-desk)] flex items-center justify-center p-6">
        <p className="text-sm text-[var(--color-ink-muted)]">Loading…</p>
      </div>
    );
  }

  // Signed-out preview
  if (!user) {
    return (
      <LandingPreview
        onSignIn={handleSignIn}
        signingIn={signingIn}
        isInviteLink={Boolean(initialUrl.invite)}
        error={bannerError}
      />
    );
  }

  // Email verification gate for newly created Email/Password accounts
  if (!isAccountVerified) {
    return (
      <div className="min-h-screen bg-[var(--color-desk)] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[5px] border-t-[var(--color-olive)] rounded-lg p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold text-[var(--color-ink)]">
            Verify your email
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
            We sent a verification link to <strong className="text-[var(--color-ink)]">{user.email}</strong>. Click it once to unlock live cloud sync with your partner.
          </p>
          {bannerError && (
            <p className="text-xs text-[var(--color-ochre)]">{bannerError}</p>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleRefreshVerification()}
              disabled={checkingVerify}
              className="px-4 py-2 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
            >
              {checkingVerify ? 'Checking…' : "I've verified — continue"}
            </button>
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              className="px-3 py-2 text-xs font-medium text-[var(--color-olive)] border border-[var(--color-paper-border)] rounded-md hover:border-[var(--color-olive)]"
            >
              Resend email
            </button>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] underline underline-offset-2"
          >
            Use a different sign-in method
          </button>
        </div>
        <OfflineIndicator />
      </div>
    );
  }

  // Joining / loading state
  if (joiningInvite || loadingRefs) {
    return (
      <div className="min-h-screen bg-[var(--color-desk)] flex items-center justify-center p-6">
        <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg px-6 py-5 text-center">
          <p className="font-display text-lg font-bold text-[var(--color-ink)]">
            {joiningInvite ? 'Joining shared Habit Card…' : 'Opening your boards…'}
          </p>
          <p className="text-xs text-[var(--color-ink-muted)] mt-1">
            Syncing with cloud storage.
          </p>
        </div>
      </div>
    );
  }

  // First-time user setup screen (no boards yet)
  if (!activeBoardId || (!loadingBoard && !board && boardRefs.length === 0)) {
    return (
      <div className="min-h-screen bg-[var(--color-desk)] flex flex-col">
        <header className="max-w-5xl w-full mx-auto px-5 sm:px-8 py-5 flex items-center justify-between gap-8 border-b border-[var(--color-paper-border)]">
          <span className="font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
            Habit Card
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-sm text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <form
            onSubmit={handleCreateBoard}
            className="max-w-md w-full bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[5px] border-t-[var(--color-olive)] rounded-lg p-6 space-y-4"
          >
            <div>
              <h1 className="font-display text-2xl font-bold text-[var(--color-ink)]">
                Set up your first spread
              </h1>
              <p className="text-xs text-[var(--color-ink-muted)] mt-1 leading-relaxed">
                Starts with all 15 habits from your printed card, ready for Weeks 1 &amp; 2 with live partner sharing.
              </p>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Board title</span>
              <input
                type="text"
                value={newBoardTitle}
                onChange={(e) => setNewBoardTitle(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Week 1 start date (Monday)</span>
              <input
                type="date"
                value={newBoardStart}
                onChange={(e) => setNewBoardStart(e.target.value)}
                required
                className="mt-1 w-full px-3 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>

            <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={newBoardAutoProgress}
                onChange={(e) => setNewBoardAutoProgress(e.target.checked)}
                className="mt-0.5 accent-[var(--color-olive)]"
              />
              <span>
                Automatically ramp up counts each week (MCQs +5, Ropes +25, Reading &amp; Dance +5m every 2 weeks, tighter screen limit)
              </span>
            </label>

            {bannerError && (
              <p className="text-xs text-[var(--color-ochre)]" role="alert">
                {bannerError}
              </p>
            )}

            <button
              type="submit"
              disabled={creatingBoard}
              className="w-full py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60"
            >
              {creatingBoard ? 'Creating board…' : 'Create Habit Card'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  const visibleSpreadWeeks = weeks.slice(spreadStartIdx, spreadStartIdx + 2);
  const canPrevSpread = spreadStartIdx > 0;
  const canNextSpread = spreadStartIdx + 2 < weeks.length;

  const focusedWeekIndex = weeks.findIndex((w) => w.id === focusedWeekId);
  const focusedWeek = focusedWeekIndex >= 0 ? weeks[focusedWeekIndex] : weeks[weeks.length - 1];
  const focusedPrevWeek = focusedWeekIndex > 0 ? weeks[focusedWeekIndex - 1] : null;

  return (
    <div className="min-h-screen bg-[var(--color-desk)] text-[var(--color-ink)] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="no-print border-b border-[var(--color-paper-border)] bg-[var(--color-paper)]/90 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView('spread');
            }}
            className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)] whitespace-nowrap shrink-0"
          >
            Habit Card
          </a>

          <nav className="flex items-center gap-5 sm:gap-7 text-sm font-medium" aria-label="Views">
            {([
              { id: 'spread', label: 'Spread' },
              { id: 'single', label: 'Focus' },
              { id: 'progress', label: 'Progress' },
            ] as Array<{ id: AppView; label: string }>).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setView(tab.id)}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                  view === tab.id
                    ? 'border-[var(--color-olive)] text-[var(--color-ink)]'
                    : 'border-transparent text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 py-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] whitespace-nowrap shrink-0 border-b-2 border-transparent"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)]"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </header>

      <main id="top" className="max-w-[1400px] w-full mx-auto px-4 sm:px-8 py-5 sm:py-7 flex-1">
        {/* Workspace Toolbar below header */}
        <div className="no-print flex flex-wrap items-center justify-between gap-x-6 gap-y-3 mb-6">
          <div className="flex items-center gap-3.5 min-w-0">
            <AvatarBadge name={cardOwnerName} src={cardOwnerAvatar} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                {boardRefs.length > 1 ? (
                  <select
                    value={activeBoardId}
                    onChange={(e) => setActiveBoardId(e.target.value)}
                    aria-label="Switch board"
                    className="font-display text-2xl font-bold text-[var(--color-ink)] bg-transparent border-b border-[var(--color-paper-border)] pr-2 focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                  >
                    {boardRefs.map((ref) => (
                      <option key={ref.boardId} value={ref.boardId}>
                        {ref.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--color-ink)] truncate">
                    {displayBoardTitle}
                  </h1>
                )}
              </div>
              <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
                {weeks.length} {weeks.length === 1 ? 'week' : 'weeks'}
                <span aria-hidden="true"> · </span>
                {members.length} {members.length === 1 ? 'member' : 'members'}
                <span aria-hidden="true"> · </span>
                {board?.autoProgress ? 'Progressive counts on' : 'Steady targets'}
                <span aria-hidden="true"> · </span>
                <span className="capitalize">{myRole}</span>
                <span aria-hidden="true"> · </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="hover:text-[var(--color-ink)] underline underline-offset-2"
                >
                  Sign out
                </button>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 text-xs font-medium bg-[var(--color-paper)] border border-[var(--color-paper-border)] text-[var(--color-ink)] rounded-md hover:border-[var(--color-olive)] transition-colors whitespace-nowrap shrink-0"
            >
              <AvatarBadge
                name={myDisplayName}
                src={userProfile?.photo || user.photoURL || ''}
                size="xs"
              />
              Profile
            </button>
            <PWAInstallButton />
            {view === 'spread' && weeks.length > 2 && (
              <div className="inline-flex items-center border border-[var(--color-paper-border)] bg-[var(--color-paper)] rounded-md overflow-hidden">
                <button
                  type="button"
                  onClick={() => setSpreadStartIdx((i) => Math.max(0, i - 1))}
                  disabled={!canPrevSpread}
                  aria-label="Previous week spread"
                  className="p-2 text-[var(--color-ink)] hover:bg-[var(--color-paper-alt)] disabled:opacity-35"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 font-mono text-xs tabular-nums text-[var(--color-ink-muted)] whitespace-nowrap">
                  W{visibleSpreadWeeks[0]?.weekNumber}–W{visibleSpreadWeeks[visibleSpreadWeeks.length - 1]?.weekNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setSpreadStartIdx((i) => Math.min(weeks.length - 2, i + 1))}
                  disabled={!canNextSpread}
                  aria-label="Next week spread"
                  className="p-2 text-[var(--color-ink)] hover:bg-[var(--color-paper-alt)] disabled:opacity-35"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {canEdit && weeks.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => setAddHabitOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add habit
                </button>
                <button
                  type="button"
                  onClick={handleAddNextWeek}
                  disabled={addingWeek}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--color-paper)] border border-[var(--color-paper-border)] text-[var(--color-ink)] rounded-md hover:border-[var(--color-olive)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--color-olive)]" />
                  {addingWeek ? 'Adding…' : `Add Week ${weeks[weeks.length - 1].weekNumber + 1}`}
                </button>
              </>
            )}
          </div>
        </div>

        {bannerError && (
          <div
            role="alert"
            className="no-print mb-5 px-4 py-3 text-xs text-[var(--color-ochre)] bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/25 rounded-md flex items-center justify-between gap-4"
          >
            <span>{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="font-medium underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {loadingBoard ? (
          <div className="py-16 text-center text-sm text-[var(--color-ink-muted)]">
            Loading your habit cards…
          </div>
        ) : weeks.length === 0 ? (
          <div className="py-16 text-center text-sm text-[var(--color-ink-muted)]">
            No weekly cards found on this board.
          </div>
        ) : view === 'spread' ? (
          <section className="print-spread grid grid-cols-1 xl:grid-cols-2 gap-6 xl:gap-10 items-stretch relative">
            <div
              className="hidden xl:block absolute top-0 bottom-0 left-1/2 -translate-x-1/2 border-l border-dashed border-[#c2bdb1] pointer-events-none"
              aria-hidden="true"
            />
            {visibleSpreadWeeks.map((week, idx) => {
              const globalIdx = spreadStartIdx + idx;
              const prevWeek = globalIdx > 0 ? weeks[globalIdx - 1] : null;
              return (
                <HabitCardView
                  key={week.id}
                  week={week}
                  previousWeek={prevWeek}
                  ownerName={cardOwnerName}
                  ownerAvatar={cardOwnerAvatar}
                  canEdit={canEdit}
                  canDelete={myRole === 'owner' && weeks.length > 1}
                  canLeaveNote
                  onToggleCheck={(habitId, dayIndex, nextVal) =>
                    void handleToggleCheck(week.id, habitId, dayIndex, nextVal)
                  }
                  onToggleExtra={(extraId, nextVal) =>
                    void handleToggleExtra(week.id, extraId, nextVal)
                  }
                  onEditWeek={() => setEditingWeek(week)}
                  onDeleteWeek={() => void handleDeleteWeek(week)}
                  onSaveNote={(note) => handleSaveNote(week.id, note)}
                  onQuickAddHabit={(h) => handleQuickAddHabit(week, h)}
                />
              );
            })}
          </section>
        ) : view === 'single' ? (
          <section className="max-w-3xl mx-auto space-y-4">
            <div className="no-print flex items-center gap-1.5 overflow-x-auto pb-1">
              {weeks.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setFocusedWeekId(w.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    focusedWeek?.id === w.id
                      ? 'bg-[var(--color-olive)] text-[#faf9f5]'
                      : 'bg-[var(--color-paper)] border border-[var(--color-paper-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {w.title}
                </button>
              ))}
            </div>
            {focusedWeek && (
              <HabitCardView
                week={focusedWeek}
                previousWeek={focusedPrevWeek}
                ownerName={cardOwnerName}
                ownerAvatar={cardOwnerAvatar}
                canEdit={canEdit}
                canDelete={myRole === 'owner' && weeks.length > 1}
                canLeaveNote
                onToggleCheck={(habitId, dayIndex, nextVal) =>
                  void handleToggleCheck(focusedWeek.id, habitId, dayIndex, nextVal)
                }
                onToggleExtra={(extraId, nextVal) =>
                  void handleToggleExtra(focusedWeek.id, extraId, nextVal)
                }
                onEditWeek={() => setEditingWeek(focusedWeek)}
                onDeleteWeek={() => void handleDeleteWeek(focusedWeek)}
                onSaveNote={(note) => handleSaveNote(focusedWeek.id, note)}
                onQuickAddHabit={(h) => handleQuickAddHabit(focusedWeek, h)}
              />
            )}
          </section>
        ) : (
          <ProgressOverview
            weeks={weeks}
            penaltyLabel={board?.penaltyLabel || '₹500 Dhannu'}
            canEdit={canEdit}
            addingWeek={addingWeek}
            onAddNextWeek={() => void handleAddNextWeek()}
            onSelectWeek={(weekId) => {
              const idx = weeks.findIndex((w) => w.id === weekId);
              if (idx >= 0) {
                setFocusedWeekId(weekId);
                setSpreadStartIdx(Math.max(0, Math.min(idx, weeks.length - 2)));
              }
              setView('single');
            }}
          />
        )}
      </main>

      <footer className="no-print max-w-[1400px] w-full mx-auto px-4 sm:px-8 py-5 border-t border-[var(--color-paper-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-ink-muted)]">
        <span>Synced live with your partner via Firestore</span>
        <span className="font-mono text-[11px] tabular-nums">
          {weeks[weeks.length - 1]?.updatedBy
            ? `Last updated by ${weeks[weeks.length - 1].updatedBy}`
            : 'Ready to check off today'}
        </span>
      </footer>

      {profileOpen && (
        <ProfileModal
          initialProfile={
            userProfile || {
              name: myDisplayName === 'Member' ? '' : myDisplayName,
              dob: '',
              gender: '',
              photo: user.photoURL || '',
            }
          }
          isBoardOwner={myRole === 'owner'}
          onClose={() => setProfileOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {addHabitOpen && weeks.length > 0 && (
        <AddHabitModal
          weeks={weeks}
          defaultWeekId={focusedWeek?.id || weeks[0].id}
          onClose={() => setAddHabitOpen(false)}
          onSubmit={handleAddHabitAcrossWeeks}
        />
      )}

      {editingWeek && (
        <WeekEditorModal
          week={editingWeek}
          onClose={() => setEditingWeek(null)}
          onSave={handleSaveWeekStructure}
        />
      )}

      {shareOpen && board && (
        <ShareModal
          board={board}
          members={members}
          currentUid={user.uid}
          myRole={myRole}
          onClose={() => setShareOpen(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 text-xs font-medium bg-[var(--color-ink)] text-[#faf9f5] rounded-md shadow-md whitespace-nowrap"
        >
          {toast}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HabitTrackerApp />
    </ErrorBoundary>
  );
}
