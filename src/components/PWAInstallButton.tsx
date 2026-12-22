import { Download, X } from 'lucide-react';
import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--color-paper)] border border-[var(--color-paper-border)] text-[var(--color-ink)] rounded-md hover:border-[var(--color-olive)] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-olive)]"
      >
        <Download className="w-3.5 h-3.5 text-[var(--color-olive)]" />
        Install app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[var(--color-paper)] border border-[var(--color-paper-border)] text-[var(--color-ink)] rounded-md hover:border-[var(--color-olive)] transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[var(--color-olive)]" />
          Install app
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="bg-[var(--color-paper)] border border-[var(--color-paper-border)] rounded-lg max-w-sm w-full p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 id="ios-install-title" className="font-display text-lg font-bold text-[var(--color-ink)]">
                  Add to Home Screen
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install instructions"
                  className="p-1 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-[var(--color-ink-muted)] space-y-2 list-decimal list-inside leading-relaxed">
                <li>Tap the <strong className="text-[var(--color-ink)]">Share</strong> button in Safari.</li>
                <li>Scroll down and choose <strong className="text-[var(--color-ink)]">Add to Home Screen</strong>.</li>
                <li>Tap <strong className="text-[var(--color-ink)]">Add</strong> to open Habit Card like a native app.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 text-xs font-medium bg-[var(--color-olive)] text-[#faf9f5] rounded-md hover:bg-[var(--color-olive-dark)]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
