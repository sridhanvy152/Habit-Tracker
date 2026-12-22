import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  updateProfile,
} from 'firebase/auth';
import React, { useEffect, useRef, useState } from 'react';
import { auth, getFriendlyErrorMessage } from '../lib/firebase';

type AuthMode = 'phone' | 'password' | 'google';

interface AuthPanelProps {
  onGoogleSignIn: () => void;
  googleLoading: boolean;
  isInviteLink: boolean;
}

declare global {
  interface Window {
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

export const AuthPanel: React.FC<AuthPanelProps> = ({
  onGoogleSignIn,
  googleLoading,
  isInviteLink,
}) => {
  const [mode, setMode] = useState<AuthMode>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Phone OTP state
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [phoneName, setPhoneName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);

  // Email / Password state
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');

  useEffect(() => {
    return () => {
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
        } catch {
          // ignore cleanup errors
        }
        delete window.recaptchaVerifier;
      }
    };
  }, []);

  const getOrCreateRecaptcha = () => {
    if (window.recaptchaVerifier) return window.recaptchaVerifier;
    const container = recaptchaContainerRef.current;
    if (!container) throw new Error('Verification container is not ready.');
    const verifier = new RecaptchaVerifier(auth, container, {
      size: 'invisible',
    });
    window.recaptchaVerifier = verifier;
    return verifier;
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const digits = phoneInput.replace(/[^\d]/g, '');
    if (digits.length < 7) {
      setError('Enter your valid mobile number.');
      return;
    }
    const fullNumber = `${countryCode}${digits}`;
    setBusy(true);
    try {
      const verifier = getOrCreateRecaptcha();
      const result = await signInWithPhoneNumber(auth, fullNumber, verifier);
      setConfirmation(result);
      setNotice(`OTP sent to ${fullNumber}. Enter the 6-digit code below.`);
    } catch (err) {
      if (window.recaptchaVerifier) {
        try {
          window.recaptchaVerifier.clear();
        } catch {
          // ignore
        }
        delete window.recaptchaVerifier;
      }
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const cred = await confirmation.confirm(otpCode.trim());
      if (phoneName.trim() && !cred.user.displayName) {
        await updateProfile(cred.user, { displayName: phoneName.trim().slice(0, 60) });
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (isSignUp) {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) {
          await updateProfile(cred.user, { displayName: fullName.trim().slice(0, 60) });
        }
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // App verification screen allows resend
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email.trim()) {
      setError('Enter your email above first, then tap Forgot password.');
      return;
    }
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setNotice('Password reset link sent to your email.');
    } catch (err) {
      setError(getFriendlyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] border-t-[4px] border-t-[var(--color-olive)] rounded-lg p-5 w-full max-w-md shadow-[0_1px_2px_rgba(30,35,27,0.04)]">
      {/* Clean segmented method selector */}
      <div
        className="grid grid-cols-3 gap-1 p-1 bg-[var(--color-paper-alt)] border border-[var(--color-paper-border)] rounded-md mb-4"
        role="tablist"
        aria-label="Sign-in method"
      >
        {([
          { id: 'phone', label: 'Mobile OTP' },
          { id: 'password', label: 'Password' },
          { id: 'google', label: 'Google' },
        ] as Array<{ id: AuthMode; label: string }>).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => {
              setMode(tab.id);
              setError(null);
              setNotice(null);
            }}
            className={`py-1.5 text-xs font-medium rounded whitespace-nowrap transition-colors ${
              mode === tab.id
                ? 'bg-white text-[var(--color-ink)] shadow-xs'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {mode === 'phone' && (
        <div className="space-y-3">
          {!confirmation ? (
            <form onSubmit={handleSendOtp} className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                  Your name (optional)
                </span>
                <input
                  type="text"
                  value={phoneName}
                  onChange={(e) => setPhoneName(e.target.value.slice(0, 60))}
                  placeholder="e.g. Dhannu"
                  className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                  Mobile number
                </span>
                <div className="mt-1 flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country code"
                    className="px-2 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] shrink-0"
                  >
                    <option value="+91">+91</option>
                    <option value="+1">+1</option>
                    <option value="+44">+44</option>
                    <option value="+61">+61</option>
                    <option value="+971">+971</option>
                  </select>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="98765 43210"
                    required
                    className="flex-1 min-w-0 px-3 py-2 text-sm font-mono bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                  />
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60"
              >
                {busy ? 'Sending OTP…' : isInviteLink ? 'Send OTP & join board' : 'Send OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                  6-digit OTP code
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                  placeholder="123456"
                  required
                  className="mt-1 w-full px-3 py-2 text-base font-mono tracking-[0.25em] text-center bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
                />
              </label>
              <button
                type="submit"
                disabled={busy || otpCode.length < 6}
                className="w-full py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60"
              >
                {busy ? 'Verifying…' : 'Verify & open card'}
              </button>
              <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)]">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmation(null);
                    setOtpCode('');
                    setNotice(null);
                  }}
                  className="hover:text-[var(--color-ink)] underline underline-offset-2"
                >
                  Change number
                </button>
                <button
                  type="button"
                  onClick={(e) => void handleSendOtp(e)}
                  disabled={busy}
                  className="text-[var(--color-olive)] font-medium hover:underline underline-offset-2"
                >
                  Resend OTP
                </button>
              </div>
            </form>
          )}
          <div ref={recaptchaContainerRef} />
        </div>
      )}

      {mode === 'password' && (
        <form onSubmit={handlePasswordSubmit} className="space-y-3">
          {isSignUp && (
            <label className="block">
              <span className="text-xs font-medium text-[var(--color-ink-muted)]">Your name</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value.slice(0, 60))}
                placeholder="e.g. Dhannu"
                required
                className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
              />
            </label>
          )}
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">Email address</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[var(--color-ink-muted)]">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              minLength={6}
              required
              className="mt-1 w-full px-3 py-2 text-sm bg-white border border-[var(--color-paper-border)] rounded-md text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-[var(--color-olive)]"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60"
          >
            {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
          </button>

          <div className="flex items-center justify-between text-xs text-[var(--color-ink-muted)] pt-0.5">
            <button
              type="button"
              onClick={() => {
                setIsSignUp((v) => !v);
                setError(null);
              }}
              className="text-[var(--color-olive)] font-medium hover:underline underline-offset-2"
            >
              {isSignUp ? 'Already have an account?' : 'Create new account'}
            </button>
            {!isSignUp && (
              <button
                type="button"
                onClick={() => void handleForgotPassword()}
                className="hover:text-[var(--color-ink)] underline underline-offset-2"
              >
                Forgot password?
              </button>
            )}
          </div>
        </form>
      )}

      {mode === 'google' && (
        <div className="space-y-3">
          <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">
            Fastest one-tap sign-in with live sync between you and your partner—no SMS setup required.
          </p>
          <button
            type="button"
            onClick={onGoogleSignIn}
            disabled={googleLoading}
            className="w-full py-2.5 text-sm font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)] transition-colors disabled:opacity-60"
          >
            {googleLoading
              ? 'Signing in…'
              : isInviteLink
              ? 'Join shared board with Google'
              : 'Continue with Google'}
          </button>
        </div>
      )}

      {notice && (
        <p className="mt-3 text-xs text-[var(--color-olive-dark)] bg-[var(--color-olive-soft)] px-3 py-2 rounded-md">
          {notice}
        </p>
      )}

      {error && (
        <p className="mt-3 text-xs text-[var(--color-ochre)] bg-[var(--color-ochre-soft)] px-3 py-2 rounded-md" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
