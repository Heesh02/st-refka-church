-- St. Refka Church Media Center - Arabic Default Language & Dynamic Video Categories
-- Idempotent migration

-- ============================================================================
-- 1. Default push_subscriptions language to Arabic ('ar')
-- ============================================================================

alter table if exists public.push_subscriptions
  alter column language set default 'ar';

create or replace function public.upsert_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_language text default 'ar',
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

  v_language := case when p_language = 'en' then 'en' else 'ar' end;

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

-- ============================================================================
-- 2. Dynamic Video Categories Table, Seed Data, RLS & Realtime
-- ============================================================================

create table if not exists public.video_categories (
  id uuid default gen_random_uuid() primary key,
  slug text not null unique,
  name_ar text not null,
  name_en text not null,
  is_default boolean not null default false,
  sort_order integer not null default 100,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

insert into public.video_categories (slug, name_ar, name_en, is_default, sort_order)
values
  ('Sermons', 'العظات', 'Sermons', true, 1),
  ('Liturgies', 'القداسات', 'Liturgies', true, 2),
  ('Bible Study', 'دراسة الكتاب المقدس', 'Bible Study', true, 3),
  ('El Hekaya', 'الحكاية و ما فيها', 'El Hekaya w Mafiha', true, 4),
  ('Youth Meeting', 'اجتماع الشباب', 'Youth Meeting', true, 5),
  ('Ma3loma', 'معلومة ع الماشي', 'Ma3loma 3al Mashy', true, 6),
  ('Kids', 'الأطفال', 'Kids', true, 7)
on conflict (slug) do nothing;

alter table public.video_categories enable row level security;

revoke all on table public.video_categories from anon;
grant select, insert, update, delete on table public.video_categories to authenticated;

drop policy if exists "Authenticated users can view video categories" on public.video_categories;
create policy "Authenticated users can view video categories"
  on public.video_categories for select
  to authenticated
  using (true);

drop policy if exists "Admins can insert video categories" on public.video_categories;
create policy "Admins can insert video categories"
  on public.video_categories for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Admins can update video categories" on public.video_categories;
create policy "Admins can update video categories"
  on public.video_categories for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

drop policy if exists "Admins can delete video categories" on public.video_categories;
create policy "Admins can delete video categories"
  on public.video_categories for delete
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
  );

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'video_categories'
  ) then
    alter publication supabase_realtime add table public.video_categories;
  end if;
end $$;
