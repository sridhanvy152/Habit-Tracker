import { Check, Copy, RefreshCw, UserMinus, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  buildShareUrl,
  fetchSharingConfig,
  removeBoardMember,
  updateBoardSettings,
  updateMemberRole,
  updateSharingConfig,
} from '../lib/habitService';
import {
  Board,
  BoardMember,
  BoardRole,
  BoardSharingConfig,
  SCHEMA_LIMITS,
} from '../types/habit';

interface ShareModalProps {
  board: Board;
  members: BoardMember[];
  currentUid: string;
  myRole: BoardRole;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  board,
  members,
  currentUid,
  myRole,
  onClose,
}) => {
  const isOwner = myRole === 'owner';
  const [sharing, setSharing] = useState<BoardSharingConfig | null>(null);
  const [loadingShare, setLoadingShare] = useState(isOwner);
  const [copied, setCopied] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [title, setTitle] = useState(board.title);
  const [penaltyLabel, setPenaltyLabel] = useState(board.penaltyLabel);
  const [autoProgress, setAutoProgress] = useState(board.autoProgress);
  const [savingSettings, setSavingSettings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!isOwner) return;
    let active = true;
    setLoadingShare(true);
    fetchSharingConfig(board.boardId)
      .then((cfg) => {
        if (active) setSharing(cfg);
      })
      .catch(() => {
        if (active) setFeedback('Could not load share link right now.');
      })
      .finally(() => {
        if (active) setLoadingShare(false);
      });
    return () => {
      active = false;
    };
  }, [board.boardId, isOwner]);

  const shareUrl = sharing
    ? buildShareUrl(board.boardId, sharing.code, sharing.defaultRole)
    : '';

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('Copy manually from the link box below.');
    }
  };

  const handleRoleToggle = async (nextRole: 'partner' | 'viewer') => {
    if (!sharing) return;
    setFeedback(null);
    try {
      const updated = await updateSharingConfig(
        board.boardId,
        nextRole,
        false,
        sharing.code
      );
      setSharing(updated);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not update role.');
    }
  };

  const handleRotate = async () => {
    if (!sharing) return;
    setRotating(true);
    setFeedback(null);
    try {
      const updated = await updateSharingConfig(
        board.boardId,
        sharing.defaultRole,
        true
      );
      setSharing(updated);
      setFeedback('Created a fresh link. Any previous invite link is now inactive.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not reset link.');
    } finally {
      setRotating(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setSavingSettings(true);
    setFeedback(null);
    try {
      await updateBoardSettings(board.boardId, currentUid, {
        title,
        penaltyLabel,
        autoProgress,
      });
      setFeedback('Board settings saved.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleMemberRole = async (uid: string, role: 'partner' | 'viewer') => {
    setFeedback(null);
    try {
      await updateMemberRole(board.boardId, uid, role);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not update member role.');
    }
  };

  const handleRemoveMember = async (uid: string) => {
    setFeedback(null);
    try {
      await removeBoardMember(board.boardId, uid);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not remove member.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-paper-border)] flex items-center justify-between gap-4">
          <div>
            <h2 id="share-modal-title" className="font-display text-xl font-bold text-[var(--color-ink)]">
              Share &amp; Settings
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
              Invite your wife with one live link. Changes sync instantly.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="p-2 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
          {isOwner ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-[var(--color-ink)]">
                  Private invite link
                </h3>
                <div className="flex items-center gap-1 p-0.5 bg-[var(--color-paper-alt)] border border-[var(--color-paper-border)] rounded-md">
                  <button
                    type="button"
                    onClick={() => handleRoleToggle('partner')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded ${
                      sharing?.defaultRole === 'partner'
                        ? 'bg-white text-[var(--color-ink)] shadow-xs'
                        : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    Can edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleToggle('viewer')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded ${
                      sharing?.defaultRole === 'viewer'
                        ? 'bg-white text-[var(--color-ink)] shadow-xs'
                        : 'text-[var(--color-ink-muted)]'
                    }`}
                  >
                    View &amp; note
                  </button>
                </div>
              </div>

              {loadingShare ? (
                <p className="text-xs text-[var(--color-ink-muted)]">Loading share link…</p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      aria-label="Shareable board link"
                      className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] truncate"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] whitespace-nowrap shrink-0"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? 'Copied' : 'Copy link'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--color-ink-muted)]">
                    <span>
                      Anyone with this link can sign in with Google and join as{' '}
                      <strong className="text-[var(--color-ink)]">
                        {sharing?.defaultRole === 'partner' ? 'Partner (tick & edit)' : 'Viewer (read & leave notes)'}
                      </strong>
                      .
                    </span>
                    <button
                      type="button"
                      onClick={handleRotate}
                      disabled={rotating}
                      className="inline-flex items-center gap-1 text-[var(--color-olive)] hover:underline whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Reset link
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : (
            <p className="text-xs text-[var(--color-ink-muted)] bg-[var(--color-paper-alt)] border border-[#e5e1d7] rounded-md p-3">
              You are viewing this shared board as a <strong className="text-[var(--color-ink)]">{myRole}</strong>. Ask the board owner for a fresh invite link if needed.
            </p>
          )}

          {/* Members */}
          <section className="pt-4 border-t border-[var(--color-paper-border)]">
            <h3 className="text-xs font-semibold text-[var(--color-ink)] mb-2.5">
              Connected members ({members.length})
            </h3>
            <ul className="divide-y divide-[#e5e1d7]">
              {members.map((m) => (
                <li key={m.uid} className="py-2 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <span className="font-medium text-[var(--color-ink)] truncate">
                      {m.displayName}
                    </span>
                    {m.uid === currentUid && (
                      <span className="text-[var(--color-ink-muted)]"> · You</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {isOwner && m.role !== 'owner' ? (
                      <>
                        <select
                          value={m.role}
                          onChange={(e) =>
                            handleMemberRole(m.uid, e.target.value as 'partner' | 'viewer')
                          }
                          aria-label={`Role for ${m.displayName}`}
                          className="px-2 py-1 text-[11px] bg-white border border-[var(--color-paper-border)] rounded text-[var(--color-ink)]"
                        >
                          <option value="partner">Partner (edit)</option>
                          <option value="viewer">Viewer (note)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveMember(m.uid)}
                          aria-label={`Remove ${m.displayName}`}
                          className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ochre)]"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <span className="text-[11px] text-[var(--color-ink-muted)] capitalize">
                        {m.role}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Owner Board Settings */}
          {isOwner && (
            <form
              onSubmit={handleSaveSettings}
              className="pt-4 border-t border-[var(--color-paper-border)] space-y-3"
            >
              <h3 className="text-xs font-semibold text-[var(--color-ink)]">
                Board preferences
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">Board name</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value.slice(0, SCHEMA_LIMITS.BOARD_TITLE_MAX))}
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-[var(--color-ink-muted)]">No-junk accountability note</span>
                  <input
                    type="text"
                    value={penaltyLabel}
                    onChange={(e) =>
                      setPenaltyLabel(e.target.value.slice(0, SCHEMA_LIMITS.PENALTY_LABEL_MAX))
                    }
                    placeholder="₹500 Dhannu"
                    className="mt-1 w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)]"
                  />
                </label>
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoProgress}
                  onChange={(e) => setAutoProgress(e.target.checked)}
                  className="mt-0.5 accent-[var(--color-olive)]"
                />
                <span>
                  Automatically increase counts when adding new weeks (e.g. MCQs +5/wk, Ropes +25/wk, Reading &amp; Dance +5m every 2 weeks)
                </span>
              </label>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-3.5 py-1.5 text-xs font-medium bg-[var(--color-ink)] text-[#faf9f5] rounded-md hover:opacity-90 disabled:opacity-50"
                >
                  {savingSettings ? 'Saving…' : 'Save preferences'}
                </button>
              </div>
            </form>
          )}

          {feedback && (
            <p className="text-xs text-[var(--color-olive-dark)] bg-[var(--color-olive-soft)] px-3 py-2 rounded-md">
              {feedback}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
