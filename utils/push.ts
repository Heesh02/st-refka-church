import { supabase } from '../supabaseClient';

export interface PushNotifyResult {
  sent: number;
  failed: number;
  removed: number;
  total: number;
  error?: string;
}

export const urlBase64ToUint8Array = (base64String: string): Uint8Array<ArrayBuffer> => {
  const normalized = base64String.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padding = '='.repeat((4 - (normalized.length % 4)) % 4);
  const base64 = normalized + padding;
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

export const isPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

export const isIosNonStandalone = (): boolean => {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return !isStandalone;
};

export const getVapidPublicKey = (): string =>
  (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();

export const extractSubscriptionKeys = (
  subscription: PushSubscription
): { endpoint: string; p256dh: string; auth: string } | null => {
  const json = subscription.toJSON();
  const endpoint = typeof json.endpoint === 'string' ? json.endpoint.trim() : '';
  const p256dh = typeof json.keys?.p256dh === 'string' ? json.keys.p256dh.trim() : '';
  const auth = typeof json.keys?.auth === 'string' ? json.keys.auth.trim() : '';

  if (!endpoint || !p256dh || !auth) {
    return null;
  }

  return { endpoint, p256dh, auth };
};

export const notifySubscribersOfNewVideo = async (videoId: string): Promise<PushNotifyResult> => {
  try {
    const { data, error } = await supabase.functions.invoke('send-video-push', {
      method: 'POST',
      body: { videoId },
    });

    if (error) {
      return { sent: 0, failed: 0, removed: 0, total: 0, error: error.message };
    }

    return {
      sent: typeof data?.sent === 'number' ? data.sent : 0,
      failed: typeof data?.failed === 'number' ? data.failed : 0,
      removed: typeof data?.removed === 'number' ? data.removed : 0,
      total: typeof data?.total === 'number' ? data.total : 0,
      error: typeof data?.error === 'string' ? data.error : undefined,
    };
  } catch (err) {
    return {
      sent: 0,
      failed: 0,
      removed: 0,
      total: 0,
      error: err instanceof Error ? err.message : 'Failed to trigger push notification',
    };
  }
};
