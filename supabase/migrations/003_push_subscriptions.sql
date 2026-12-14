-- St. Refka Church Media Center - Web Push Subscriptions Schema & RPC
-- Idempotent migration for storing user Web Push subscriptions

create table if not exists public.push_subscriptions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  language text not null default 'en' check (language in ('en', 'ar')),
  user_agent text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create index if not exists idx_push_subscriptions_user_id
  on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;

revoke all on table public.push_subscriptions from anon;
grant select, insert, update, delete on table public.push_subscriptions to authenticated;

drop policy if exists "Users can view own push subscriptions" on public.push_subscriptions;
create policy "Users can view own push subscriptions"
  on public.push_subscriptions for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own push subscriptions" on public.push_subscriptions;
create policy "Users can insert own push subscriptions"
  on public.push_subscriptions for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update own push subscriptions" on public.push_subscriptions;
create policy "Users can update own push subscriptions"
  on public.push_subscriptions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete own push subscriptions" on public.push_subscriptions;
create policy "Users can delete own push subscriptions"
  on public.push_subscriptions for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.upsert_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_language text default 'en',
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_language text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_endpoint is null or p_endpoint !~ '^https://' then
    raise exception 'Invalid push subscription endpoint';
  end if;

  if p_p256dh is null or length(trim(p_p256dh)) = 0 or p_auth is null or length(trim(p_auth)) = 0 then
    raise exception 'Push subscription keys are required';
  end if;

  v_language := case when p_language = 'ar' then 'ar' else 'en' end;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, language, user_agent)
  values (v_user_id, trim(p_endpoint), trim(p_p256dh), trim(p_auth), v_language, p_user_agent)
  on conflict (endpoint) do update
  set
    user_id = v_user_id,
    p256dh = excluded.p256dh,
    auth = excluded.auth,
    language = excluded.language,
    user_agent = excluded.user_agent,
    updated_at = timezone('utc'::text, now());
end;
$$;

revoke all on function public.upsert_push_subscription(text, text, text, text, text) from public, anon;
grant execute on function public.upsert_push_subscription(text, text, text, text, text) to authenticated;
