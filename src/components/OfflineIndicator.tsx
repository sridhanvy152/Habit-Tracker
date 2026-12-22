import React, { useEffect, useState } from 'react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-4 right-4 z-50 px-3.5 py-2 text-xs font-medium bg-[var(--color-ochre-soft)] border border-[var(--color-ochre)]/40 text-[var(--color-ochre)] rounded-md shadow-sm"
    >
      Offline — showing cached copy until connection returns
    </div>
  );
};
