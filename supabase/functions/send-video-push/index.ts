// Supabase Edge Function: send-video-push
// Sends localized Web Push notifications when a new video is added (admin only)
// or sends a test notification to the authenticated caller's subscribed device(s).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { sendWebPush, type VapidConfig } from './webpush.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

interface PushSubscriptionRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  language: string | null;
}

const buildVideoPayload = (
  video: { id: string; title: string; thumbnail_url: string | null },
  language: string | null
) => {
  const isArabic = language !== 'en';
  return {
    title: isArabic ? 'تمت إضافة فيديو جديد' : 'New Video Added',
    body: isArabic
      ? `تمت إضافة ${video.title} إلى المكتبة`
      : `${video.title} has been added to the library`,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    image: video.thumbnail_url || undefined,
    url: `/video/${video.id}`,
    videoId: video.id,
    tag: `new-video-${video.id}`,
    dir: isArabic ? 'rtl' : 'ltr',
    lang: isArabic ? 'ar' : 'en',
  };
};

const buildTestPayload = (language: string | null) => {
  const isArabic = language !== 'en';
  return {
    title: isArabic ? 'المركز الإعلامي لكنيسة القديسة رفقة' : 'St. Refka Media Center',
    body: isArabic
      ? 'إشعارات الدفع مفعلة وتعمل بنجاح على هذا الجهاز.'
      : 'Push notifications are active and working on this device.',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    url: '/settings',
    tag: 'test-push',
    dir: isArabic ? 'rtl' : 'ltr',
    lang: isArabic ? 'ar' : 'en',
  };
};

const sendInBatches = async (
  subscriptions: PushSubscriptionRow[],
  buildPayload: (sub: PushSubscriptionRow) => Record<string, unknown>,
  vapid: VapidConfig
) => {
  const BATCH_SIZE = 20;
  let sent = 0;
  let failed = 0;
  const goneEndpoints: string[] = [];

  for (let i = 0; i < subscriptions.length; i += BATCH_SIZE) {
    const batch = subscriptions.slice(i, i + BATCH_SIZE);
    const results = await Promise.allSettled(
      batch.map(async (sub) => {
        const res = await sendWebPush(
          { endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth },
          buildPayload(sub),
          vapid
        );
        return { endpoint: sub.endpoint, res };
      })
    );

    for (const outcome of results) {
      if (outcome.status === 'fulfilled') {
        if (outcome.value.res.ok) {
          sent += 1;
        } else {
          failed += 1;
          if (outcome.value.res.gone) {
            goneEndpoints.push(outcome.value.endpoint);
          }
        }
      } else {
        failed += 1;
      }
    }
  }

  return { sent, failed, goneEndpoints };
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is not configured' }, 500);
    }

    const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY')?.trim() ?? '';
    const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY')?.trim() ?? '';
    const vapidSubject = Deno.env.get('VAPID_SUBJECT')?.trim() || 'mailto:admin@st-refka.church';

    if (!vapidPublicKey || !vapidPrivateKey) {
      return jsonResponse({ error: 'VAPID keys are not configured' }, 503);
    }

    const vapid: VapidConfig = {
      publicKey: vapidPublicKey,
      privateKey: vapidPrivateKey,
      subject: vapidSubject,
    };

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
      error: callerError,
    } = await userClient.auth.getUser();

    if (callerError || !caller) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json().catch(() => ({}));

    if (body?.mode === 'test') {
      let query = adminClient
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth, language')
        .eq('user_id', caller.id);

      if (typeof body.endpoint === 'string' && body.endpoint.trim()) {
        query = query.eq('endpoint', body.endpoint.trim());
      }

      const { data: subs, error: subsError } = await query;
      if (subsError) throw subsError;

      const subscriptions = (subs ?? []) as PushSubscriptionRow[];
      const overrideLang = body.language === 'ar' || body.language === 'en' ? body.language : null;
      const { sent, failed, goneEndpoints } = await sendInBatches(
        subscriptions,
        (sub) => buildTestPayload(overrideLang ?? sub.language),
        vapid
      );

      if (goneEndpoints.length > 0) {
        await adminClient.from('push_subscriptions').delete().in('endpoint', goneEndpoints);
      }

      return jsonResponse({
        sent,
        failed,
        removed: goneEndpoints.length,
        total: subscriptions.length,
      });
    }

    const videoId = typeof body?.videoId === 'string' ? body.videoId.trim() : '';
    if (!videoId) {
      return jsonResponse({ error: 'videoId is required' }, 400);
    }

    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single();

    if (profileError || callerProfile?.role !== 'admin') {
      return jsonResponse({ error: 'Forbidden: admin role required' }, 403);
    }

    const { data: video, error: videoError } = await adminClient
      .from('media_items')
      .select('id, title, thumbnail_url')
      .eq('id', videoId)
      .maybeSingle();

    if (videoError) throw videoError;
    if (!video) {
      return jsonResponse({ error: 'Video not found' }, 404);
    }

    const { data: subs, error: subsError } = await adminClient
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth, language');

    if (subsError) throw subsError;

    const subscriptions = (subs ?? []) as PushSubscriptionRow[];
    const { sent, failed, goneEndpoints } = await sendInBatches(
      subscriptions,
      (sub) => buildVideoPayload(video, sub.language),
      vapid
    );

    if (goneEndpoints.length > 0) {
      await adminClient.from('push_subscriptions').delete().in('endpoint', goneEndpoints);
    }

    return jsonResponse({
      sent,
      failed,
      removed: goneEndpoints.length,
      total: subscriptions.length,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
