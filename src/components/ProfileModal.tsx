import { Camera, Trash2, X } from 'lucide-react';
import React, { useRef, useState } from 'react';
import { formatProfileBoardTitle } from '../lib/habitService';
import { GenderOption, SCHEMA_LIMITS, UserProfile } from '../types/habit';
import { AvatarBadge } from './AvatarBadge';

interface ProfileModalProps {
  initialProfile: UserProfile;
  isBoardOwner: boolean;
  onClose: () => void;
  onSave: (profile: {
    name: string;
    dob: string;
    gender: GenderOption;
    photo: string;
  }) => Promise<void>;
}

/** Resizes uploaded photo to a crisp 144x144 JPEG data URL well inside Firestore's 32KB cap */
function compressImageToAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('That file does not look like a valid image.'));
      img.onload = () => {
        const size = 144;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image resizing is unavailable in this browser.'));
          return;
        }
        // Center-crop square
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#f3f0ea';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

        // Try qualities down until safely under SCHEMA_LIMITS.PHOTO_MAX
        for (const q of [0.82, 0.72, 0.6, 0.48]) {
          const dataUrl = canvas.toDataURL('image/jpeg', q);
          if (dataUrl.length <= SCHEMA_LIMITS.PHOTO_MAX) {
            resolve(dataUrl);
            return;
          }
        }
        reject(new Error('Photo is still too large after compression. Try a simpler image.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function calculateAge(dobIso: string): number | null {
  if (!SCHEMA_LIMITS.DATE_REGEX.test(dobIso)) return null;
  const [y, m, d] = dobIso.split('-').map(Number);
  const now = new Date();
  let age = now.getFullYear() - y;
  const notYet =
    now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  if (notYet) age--;
  return age >= 0 && age <= 125 ? age : null;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  initialProfile,
  isBoardOwner,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(initialProfile.name || '');
  const [dob, setDob] = useState(initialProfile.dob || '');
  const [gender, setGender] = useState<GenderOption>(initialProfile.gender || '');
  const [photo, setPhoto] = useState(initialProfile.photo || '');
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const previewTitle = formatProfileBoardTitle(name);
  const age = calculateAge(dob);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessingPhoto(true);
    setError(null);
    try {
      const dataUrl = await compressImageToAvatar(file);
      setPhoto(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process photo.');
    } finally {
      setProcessingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter your name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: cleanName,
        dob: dob.trim(),
        gender,
        photo,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[4px] border-t-[var(--color-olive)] rounded-lg w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-paper-border)] flex items-center justify-between gap-4">
          <div>
            <h2 id="profile-modal-title" className="font-display text-xl font-bold text-[var(--color-ink)]">
              Your profile
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)] mt-0.5">
              DOB and gender stay private to your account.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4">
          {/* Photo upload + live card title preview */}
          <div className="flex items-center gap-4 pb-4 border-b border-[#e5e1d7]">
            <AvatarBadge name={name} src={photo} size="lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="font-display text-base font-bold text-[var(--color-ink)] truncate">
                {previewTitle}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processingPhoto}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] hover:border-[var(--color-olive)] disabled:opacity-60"
                >
                  <Camera className="w-3.5 h-3.5 text-[var(--color-olive)]" />
                  {processingPhoto ? 'Resizing…' : photo ? 'Change photo' : 'Upload photo'}
                </button>
                {photo && (
                  <button
                    type="button"
                    onClick={() => setPhoto('')}
                    className="inline-flex items-center gap-1 text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ochre)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">
              Name {isBoardOwner && <span className="text-[var(--color-ink)]">(updates card title)</span>}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, SCHEMA_LIMITS.OWNER_NAME_MAX))}
              placeholder="e.g. Dhannu"
              required
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                Date of birth {age !== null ? `· ${age} yrs` : ''}
              </span>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                max={new Date().toISOString().slice(0, 10)}
                className="mt-1 w-full px-3 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Gender</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderOption)}
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              >
                <option value="">Select…</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="non-binary">Non-binary</option>
                <option value="prefer-not-to-say">Prefer not to say</option>
              </select>
            </label>
          </div>

          {error && (
            <p className="text-xs text-[var(--color-ochre)]" role="alert">
              {error}
            </p>
          )}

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
              disabled={saving || processingPhoto || !name.trim()}
              className="px-4 py-2 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
