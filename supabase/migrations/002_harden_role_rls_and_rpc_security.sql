-- 1. Harden handle_new_user() trigger function and revoke direct RPC execution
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

revoke all on function public.handle_new_user() from public, anon, authenticated;

-- 2. Prevent privilege escalation on public.profiles.role
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  caller_is_admin boolean;
begin
  -- Allow service_role / SQL editor / migrations (when auth.uid() is null)
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.role := 'user';
    return new;
  end if;

  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    select exists (
      select 1 from public.profiles
      where id = auth.uid() and role = 'admin'
    ) into caller_is_admin;

    if not caller_is_admin then
      raise exception 'Only administrators can change user roles';
    end if;

    if new.id = auth.uid() then
      raise exception 'Administrators cannot change their own role';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_role_escalation() from public, anon, authenticated;

drop trigger if exists enforce_profile_role_security on public.profiles;
create trigger enforce_profile_role_security
  before insert or update on public.profiles
  for each row execute procedure public.prevent_role_escalation();

-- 3. Add safe INSERT and admin DELETE policies on public.profiles if missing
drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Admins can delete other profiles" on public.profiles;
create policy "Admins can delete other profiles"
  on public.profiles for delete
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.role = 'admin'
    )
    and id <> (select auth.uid())
  );

-- 4. Switch load_media_with_stats to SECURITY INVOKER, ignore spoofed p_user_id, revoke anon
-- Preserves exact existing argument default and return column order!
create or replace function public.load_media_with_stats(p_user_id uuid default null)
returns table (
  id uuid,
  youtube_id text,
  title text,
  description text,
  category text,
  thumbnail_url text,
  views integer,
  created_at timestamp with time zone,
  likes_count bigint,
  comments_count bigint,
  is_liked boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    m.id,
    m.youtube_id,
    m.title,
    coalesce(m.description, '') as description,
    m.category,
    coalesce(m.thumbnail_url, '') as thumbnail_url,
    coalesce(m.views, 0) as views,
    m.created_at,
    coalesce(l.likes_count, 0) as likes_count,
    coalesce(c.comments_count, 0) as comments_count,
    exists (
      select 1
      from public.video_likes vl
      where vl.video_id = m.id
        and vl.user_id = (select auth.uid())
    ) as is_liked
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

revoke all on function public.load_media_with_stats(uuid) from public, anon;
grant execute on function public.load_media_with_stats(uuid) to authenticated;

-- 5. Require auth.uid() in increment_media_views and revoke anon execute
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

revoke all on function public.increment_media_views(uuid) from public, anon;
grant execute on function public.increment_media_views(uuid) to authenticated;

-- 6. Revoke anon table privileges on all 6 authenticated-only tables (resolves lint 0026)
revoke all on table
  public.profiles,
  public.media_items,
  public.church_events,
  public.video_comments,
  public.video_likes,
  public.user_favorites
from anon;
