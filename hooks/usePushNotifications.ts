import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { Language, User } from '../types';
import {
  extractSubscriptionKeys,
  getVapidPublicKey,
  isIosNonStandalone,
  isPushSupported,
  urlBase64ToUint8Array,
} from '../utils/push';

export type PushPermissionState = NotificationPermission | 'unsupported';

export interface SubscribeResult {
  ok: boolean;
  reason?:
    | 'unsupported'
    | 'ios_install_required'
    | 'not_configured'
    | 'permission_denied'
    | 'error';
  error?: string;
}

export interface TestPushResult {
  ok: boolean;
  sent: number;
  error?: string;
}

const getPermissionState = (): PushPermissionState => {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
};

const getActiveRegistration = async (
  registerIfMissing: boolean
): Promise<ServiceWorkerRegistration | null> => {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }

  let registration = (await navigator.serviceWorker.getRegistration()) ?? null;
  if (!registration && registerIfMissing) {
    const buildTs = typeof __APP_BUILD_TS__ !== 'undefined' ? __APP_BUILD_TS__ : 'dev';
    registration = await navigator.serviceWorker.register(`/sw.js?v=${buildTs}`);
  }

  if (!registration) return null;

  if (!registration.active && registerIfMissing) {
    const worker = registration.installing || registration.waiting;
    if (worker) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 4000);
        const onStateChange = () => {
          if (worker.state === 'activated' || worker.state === 'redundant') {
            window.clearTimeout(timer);
            worker.removeEventListener('statechange', onStateChange);
            resolve();
          }
        };
        worker.addEventListener('statechange', onStateChange);
      });
    }
  }

  return registration;
};

export const usePushNotifications = ({
  user,
  language,
}: {
  user: User | null;
  language: Language;
}) => {
  const isSupported = isPushSupported();
  const isIosInstallRequired = isIosNonStandalone();
  const vapidPublicKey = getVapidPublicKey();
  const isConfigured = Boolean(vapidPublicKey);

  const [permission, setPermission] = useState<PushPermissionState>(() => getPermissionState());
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const syncSubscriptionRecord = useCallback(
    async (subscription: PushSubscription, lang: Language) => {
      const keys = extractSubscriptionKeys(subscription);
      if (!keys) return false;
      const { error } = await supabase.rpc('upsert_push_subscription', {
        p_endpoint: keys.endpoint,
        p_p256dh: keys.p256dh,
        p_auth: keys.auth,
        p_language: lang,
        p_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      });
      if (error) {
        throw error;
      }
      return true;
    },
    []
  );

  // Check existing browser push subscription when user signs in
  useEffect(() => {
    let active = true;
    setPermission(getPermissionState());

    if (!user || !isSupported) {
      setIsSubscribed(false);
      return () => {
        active = false;
      };
    }

    const inspectExistingSubscription = async () => {
      try {
        const registration = await getActiveRegistration(false);
        if (!active || !registration) {
          if (active) setIsSubscribed(false);
          return;
        }
        const existing = await registration.pushManager.getSubscription();
        if (!active) return;

        if (existing && Notification.permission === 'granted') {
          setIsSubscribed(true);
          try {
            await syncSubscriptionRecord(existing, language);
          } catch {
            // Non-blocking sync failure on startup
          }
        } else {
          setIsSubscribed(false);
        }
      } catch {
        if (active) setIsSubscribed(false);
      }
    };

    void inspectExistingSubscription();

    return () => {
      active = false;
    };
  }, [user?.id, isSupported, language, syncSubscriptionRecord]);

  const subscribe = useCallback(async (): Promise<SubscribeResult> => {
    if (!user) {
      return { ok: false, reason: 'error', error: 'Not authenticated' };
    }
    if (isIosInstallRequired) {
      return { ok: false, reason: 'ios_install_required' };
    }
    if (!isSupported) {
      return { ok: false, reason: 'unsupported' };
    }
    if (!vapidPublicKey) {
      return { ok: false, reason: 'not_configured' };
    }

    setIsLoading(true);
    try {
      const permResult = await Notification.requestPermission();
      setPermission(permResult);
      if (permResult !== 'granted') {
        setIsSubscribed(false);
        return { ok: false, reason: 'permission_denied' };
      }

      const registration = await getActiveRegistration(true);
      if (!registration) {
        return { ok: false, reason: 'unsupported' };
      }

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      await syncSubscriptionRecord(subscription, language);
      setIsSubscribed(true);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        reason: 'error',
        error: err instanceof Error ? err.message : 'Failed to enable push notifications',
      };
    } finally {
      setIsLoading(false);
    }
  }, [user, isIosInstallRequired, isSupported, vapidPublicKey, language, syncSubscriptionRecord]);

  const unsubscribe = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!isSupported) {
      setIsSubscribed(false);
      return { ok: true };
    }

    setIsLoading(true);
    try {
      const registration = await getActiveRegistration(false);
      const subscription = registration ? await registration.pushManager.getSubscription() : null;

      if (subscription) {
        if (user) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', subscription.endpoint)
            .eq('user_id', user.id);
        }
        await subscription.unsubscribe();
      }

      setIsSubscribed(false);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to disable push notifications',
      };
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, user]);

  const sendTestPush = useCallback(async (): Promise<TestPushResult> => {
    if (!user || !isSupported) {
      return { ok: false, sent: 0, error: 'Push notifications are not enabled' };
    }

    setIsSendingTest(true);
    try {
      const registration = await getActiveRegistration(false);
      const subscription = registration ? await registration.pushManager.getSubscription() : null;
      if (!subscription) {
        return { ok: false, sent: 0, error: 'No active push subscription found' };
      }

      await syncSubscriptionRecord(subscription, language);

      const { data, error } = await supabase.functions.invoke('send-video-push', {
        method: 'POST',
        body: {
          mode: 'test',
          language,
          endpoint: subscription.endpoint,
        },
      });

      if (error) {
        return { ok: false, sent: 0, error: error.message };
      }

      const sent = typeof data?.sent === 'number' ? data.sent : 0;
      if (sent === 0) {
        return {
          ok: false,
          sent: 0,
          error: typeof data?.error === 'string' ? data.error : 'No notification was delivered',
        };
      }

      return { ok: true, sent };
    } catch (err) {
      return {
        ok: false,
        sent: 0,
        error: err instanceof Error ? err.message : 'Failed to send test notification',
      };
    } finally {
      setIsSendingTest(false);
    }
  }, [user, isSupported, language, syncSubscriptionRecord]);

  const cleanupOnLogout = useCallback(async (): Promise<void> => {
    if (!isSupported) {
      setIsSubscribed(false);
      return;
    }

    try {
      const registration = await getActiveRegistration(false);
      const subscription = registration ? await registration.pushManager.getSubscription() : null;
      if (subscription) {
        if (user) {
          await supabase
            .from('push_subscriptions')
            .delete()
            .eq('endpoint', subscription.endpoint)
            .eq('user_id', user.id);
        }
        await subscription.unsubscribe();
      }
    } catch {
      // Never block logout if push cleanup fails
    } finally {
      setIsSubscribed(false);
    }
  }, [isSupported, user]);

  return {
    isSupported,
    isIosInstallRequired,
    isConfigured,
    permission,
    isSubscribed,
    isLoading,
    isSendingTest,
    subscribe,
    unsubscribe,
    sendTestPush,
    cleanupOnLogout,
  };
};
