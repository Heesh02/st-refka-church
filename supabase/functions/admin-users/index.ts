// Supabase Edge Function: admin-users
// Lists users (with emails from auth.users) and permanently deletes users for verified admins.
// Deploy with: supabase functions deploy admin-users

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, DELETE, OPTIONS',
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return jsonResponse({ error: 'Server environment is not configured' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return jsonResponse({ error: 'Missing Authorization header' }, 401);
    }

    // Verify caller identity using the caller's JWT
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

    const { data: callerProfile, error: profileError } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single();

    if (profileError || callerProfile?.role !== 'admin') {
      return jsonResponse({ error: 'Forbidden: admin role required' }, 403);
    }

    if (req.method === 'GET') {
      const [{ data: profiles, error: profilesErr }, { data: authList, error: authErr }] =
        await Promise.all([
          adminClient.from('profiles').select('id, full_name, role').order('full_name', { ascending: true }),
          adminClient.auth.admin.listUsers({ perPage: 1000 }),
        ]);

      if (profilesErr) throw profilesErr;
      if (authErr) throw authErr;

      const emailMap = new Map<string, string>();
      authList.users.forEach((u) => {
        if (u.email) emailMap.set(u.id, u.email);
      });

      const users = (profiles ?? []).map((p) => ({
        id: p.id,
        full_name: p.full_name,
        role: p.role,
        email: emailMap.get(p.id),
      }));

      return jsonResponse({ users });
    }

    if (req.method === 'DELETE') {
      const body = await req.json();
      const targetUserId = typeof body?.userId === 'string' ? body.userId : '';

      if (!targetUserId) {
        return jsonResponse({ error: 'userId is required' }, 400);
      }

      if (targetUserId === caller.id) {
        return jsonResponse({ error: 'Admins cannot delete their own account' }, 400);
      }

      const { error: deleteErr } = await adminClient.auth.admin.deleteUser(targetUserId);
      if (deleteErr) throw deleteErr;

      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return jsonResponse({ error: message }, 500);
  }
});
