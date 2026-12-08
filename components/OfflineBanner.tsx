import React, { useEffect, useState } from 'react';
import { TRANSLATIONS } from '../constants';
import { getStoredLanguage } from '../utils/storage';

interface OfflineBannerProps {
  message?: string;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({ message }) => {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  if (!isOffline) return null;

  const t = TRANSLATIONS[getStoredLanguage()];

  return (
    <div
      role="status"
      className="sticky top-0 z-[60] bg-amber-500 text-zinc-900 text-sm font-medium text-center py-2 px-4 shadow-sm"
    >
      {message ?? t.offlineMessage}
    </div>
  );
};
