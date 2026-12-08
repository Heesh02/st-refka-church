-- St. Refka Church Media Center - Complete Idempotent Schema & RLS Migration
-- Run this in Supabase SQL Editor or via `supabase db push`

-- ============================================================================
-- 1. Tables
-- ============================================================================

create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade not null primary key,
  full_name text,
  phone text,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles add column if not exists phone text;

create table if not exists public.media_items (
  id uuid default gen_random_uuid() primary key,
  youtube_id text not null,
  title text not null,
  description text,
  category text not null,
  thumbnail_url text,
  views integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.media_items add column if not exists created_by uuid references public.profiles(id) on delete set null;

create table if not exists public.church_events (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  event_date timestamp with time zone not null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.video_comments (
  id uuid default gen_random_uuid() primary key,
  video_id uuid references public.media_items(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

create table if not exists public.video_likes (
  video_id uuid references public.media_items(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (video_id, user_id)
);

create table if not exists public.user_favorites (
  user_id uuid references public.profiles(id) on delete cascade not null,
  video_id uuid references public.media_items(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  primary key (user_id, video_id)
);

-- ============================================================================
-- 2. Helper Functions & Triggers
-- ============================================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', new.email, 'User'),
    coalesce(new.raw_user_meta_data->>'phone', new.phone),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Prevent privilege escalation: non-admins cannot set or change `role`,
-- and admins cannot change their own role.
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role / postgres migrations (when auth.uid() is null)
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'user';
    return new;
  end if;

  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    if not public.is_admin() then
      raise exception 'Only administrators can change user roles';
    end if;
    if new.id = auth.uid() then
      raise exception 'Administrators cannot change their own role';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_profile_role_security on public.profiles;
create trigger enforce_profile_role_security
  before insert or update on public.profiles
  for each row execute procedure public.prevent_role_escalation();

-- ============================================================================
-- 3. Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.media_items enable row level security;
alter table public.church_events enable row level security;
alter table public.video_comments enable row level security;
alter table public.video_likes enable row level security;
alter table public.user_favorites enable row level security;

-- Profiles
drop policy if exists "Authenticated users can read profiles" on public.profiles;
create policy "Authenticated users can read profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile or admin can update roles" on public.profiles;
create policy "Users can update own profile or admin can update roles"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

drop policy if exists "Admins can delete other profiles" on public.profiles;
create policy "Admins can delete other profiles"
  on public.profiles for delete
  to authenticated
  using (public.is_admin() and id <> auth.uid());

-- Media Items
drop policy if exists "Authenticated users can view media items" on public.media_items;
create policy "Authenticated users can view media items"
  on public.media_items for select
  to authenticated
  using (true);

drop policy if exists "Admins can insert media items" on public.media_items;
create policy "Admins can insert media items"
  on public.media_items for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update media items" on public.media_items;
create policy "Admins can update media items"
  on public.media_items for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete media items" on public.media_items;
create policy "Admins can delete media items"
  on public.media_items for delete
  to authenticated
  using (public.is_admin());

-- Church Events
drop policy if exists "Authenticated users can view church events" on public.church_events;
create policy "Authenticated users can view church events"
  on public.church_events for select
  to authenticated
  using (true);

drop policy if exists "Admins can insert church events" on public.church_events;
create policy "Admins can insert church events"
  on public.church_events for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update church events" on public.church_events;
create policy "Admins can update church events"
  on public.church_events for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete church events" on public.church_events;
create policy "Admins can delete church events"
  on public.church_events for delete
  to authenticated
  using (public.is_admin());

-- Video Comments
drop policy if exists "Authenticated users can view comments" on public.video_comments;
create policy "Authenticated users can view comments"
  on public.video_comments for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own comments" on public.video_comments;
create policy "Users can insert own comments"
  on public.video_comments for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own comments" on public.video_comments;
create policy "Users can update own comments"
  on public.video_comments for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own comments or admins can moderate" on public.video_comments;
create policy "Users can delete own comments or admins can moderate"
  on public.video_comments for delete
  to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Video Likes
drop policy if exists "Authenticated users can view likes" on public.video_likes;
create policy "Authenticated users can view likes"
  on public.video_likes for select
  to authenticated
  using (true);

drop policy if exists "Users can like videos as themselves" on public.video_likes;
create policy "Users can like videos as themselves"
  on public.video_likes for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove own likes" on public.video_likes;
create policy "Users can remove own likes"
  on public.video_likes for delete
  to authenticated
  using (auth.uid() = user_id);

-- User Favorites
drop policy if exists "Users can view own favorites" on public.user_favorites;
create policy "Users can view own favorites"
  on public.user_favorites for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can add own favorites" on public.user_favorites;
create policy "Users can add own favorites"
  on public.user_favorites for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove own favorites" on public.user_favorites;
create policy "Users can remove own favorites"
  on public.user_favorites for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- 4. RPC Functions
-- ============================================================================

create or replace function public.load_media_with_stats(p_user_id uuid default auth.uid())
returns table (
  id uuid,
  youtube_id text,
  title text,
  description text,
  category text,
  thumbnail_url text,
  views integer,
  likes_count bigint,
  comments_count bigint,
  is_liked boolean,
  created_at timestamp with time zone
)
language sql
stable
security definer
set search_path = public
as $$
  select
    m.id,
    m.youtube_id,
    m.title,
    m.description,
    m.category,
    m.thumbnail_url,
    m.views,
    coalesce(l.likes_count, 0) as likes_count,
    coalesce(c.comments_count, 0) as comments_count,
    exists (
      select 1 from public.video_likes vl
      where vl.video_id = m.id and vl.user_id = auth.uid()
    ) as is_liked,
    m.created_at
  from public.media_items m
  left join (
    select video_id, count(*)::bigint as likes_count
    from public.video_likes
    group by video_id
  ) l on l.video_id = m.id
  left join (
    select video_id, count(*)::bigint as comments_count
    from public.video_comments
    group by video_id
  ) c on c.video_id = m.id
  order by m.created_at desc;
$$;

revoke all on function public.load_media_with_stats(uuid) from public;
grant execute on function public.load_media_with_stats(uuid) to authenticated;

create or replace function public.increment_media_views(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  update public.media_items
  set views = coalesce(views, 0) + 1
  where id = p_id;
end;
$$;

revoke all on function public.increment_media_views(uuid) from public;
grant execute on function public.increment_media_views(uuid) to authenticated;

-- ============================================================================
-- 5. Realtime Publication
-- ============================================================================

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'media_items'
  ) then
    alter publication supabase_realtime add table public.media_items;
  end if;
end $$;
