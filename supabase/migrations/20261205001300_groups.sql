-- Guruhlar, sinflar va bildirishnomalar. Yangi jadvallarga to'g'ridan-to'g'ri ruxsat yo'q: hammasi funksiyalar orqali.
-- Guruhni har bir faol foydalanuvchi, sinfni faqat tasdiqlangan o'qituvchi (yoki admin) ochadi.
-- Mavjud ma'lumot o'zgarmaydi. Qayta ishga tushirsa bo'ladi.

create table if not exists public.study_groups (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('group', 'class')),
  name text not null check (char_length(name) between 1 and 80),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);
create table if not exists public.group_sets (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  set_id uuid not null references public.study_sets (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (group_id, set_id)
);
create index if not exists group_sets_set_idx on public.group_sets (set_id);
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('share', 'member', 'set', 'announcement')),
  actor_id uuid references public.profiles (id) on delete cascade,
  group_id uuid references public.study_groups (id) on delete cascade,
  set_id uuid references public.study_sets (id) on delete cascade,
  message text check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_sets enable row level security;
alter table public.notifications enable row level security;
revoke all on public.study_groups, public.group_members, public.group_sets, public.notifications from anon, authenticated;

-- ---------- kim ko'radi ----------
create or replace function public.is_group_member(p_group uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = p_group and m.user_id = auth.uid())
$$;

-- to'plam men a'zo bo'lgan guruh yoki sinfga qo'shilganmi
create or replace function public.in_my_group(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_sets gs
    join public.group_members m on m.group_id = gs.group_id
    join public.profiles p on p.id = m.user_id
    where gs.set_id = p_set and m.user_id = auth.uid() and p.suspended_at is null
  )
$$;

-- a'zolar to'plamni faqat ko'radi va o'rganadi (tahrirlash va nusxa olish yo'q)
create or replace function public.can_view_set(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.study_sets s
    where s.id = p_set and (
      s.owner_id = auth.uid()
      or (s.visibility = 'public' and s.status = 'published')
      or (s.status in ('published', 'archived') and exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid()))
      or (s.status = 'published' and public.in_my_group(s.id))
    )
  ) or public.is_admin()
$$;

create or replace function public.can_study_set(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.study_sets s
    where s.id = p_set and (
      (s.owner_id = auth.uid() and s.status <> 'deleted')
      or (s.visibility = 'public' and s.status = 'published')
      or (s.status = 'published' and exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid() and h.can_study))
      or (s.status = 'published' and public.in_my_group(s.id))
    )
  )
$$;

drop policy if exists sets_select on public.study_sets;
create policy sets_select on public.study_sets for select using (
  owner_id = auth.uid()
  or (visibility = 'public' and status = 'published')
  or (status in ('published', 'archived') and exists (select 1 from public.study_set_shares h where h.set_id = study_sets.id and h.user_id = auth.uid()))
  or (status = 'published' and public.in_my_group(id))
  or public.is_admin()
);

-- ---------- guruh va sinf amallari ----------
create or replace function public.create_group(p_name text, p_kind text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid; new_code text;
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_kind = 'class' and not (public.has_role('teacher') or public.is_admin()) then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.study_groups g where g.owner_id = auth.uid()) >= 20 then
    raise exception 'too many attempts' using errcode = '54000';
  end if;
  loop
    new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    exit when not exists (select 1 from public.study_groups g where g.code = new_code);
  end loop;
  insert into public.study_groups (kind, name, owner_id, code) values (p_kind, btrim(p_name), auth.uid(), new_code) returning id into new_id;
  insert into public.group_members (group_id, user_id) values (new_id, auth.uid());
  return new_id;
end $$;

-- null: bunday kod yo'q
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare g public.study_groups; added integer;
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- kodni terib topishga qarshi
  if (select count(*) from public.audit_logs a where a.actor_id = auth.uid() and a.action = 'group.join' and a.created_at > now() - interval '1 hour') >= 20 then
    raise exception 'too many attempts, try again later' using errcode = '54000';
  end if;
  insert into public.audit_logs (actor_id, action, target_type, target_id) values (auth.uid(), 'group.join', 'group', '');
  select * into g from public.study_groups s where s.code = upper(btrim(p_code));
  if not found then return null; end if;
  if (select count(*) from public.group_members m where m.group_id = g.id) >= 200 then
    raise exception 'too many attempts' using errcode = '54000';
  end if;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then
    -- guruhda hammaga, sinfda faqat o'qituvchiga xabar
    insert into public.notifications (user_id, type, actor_id, group_id)
    select m.user_id, 'member', auth.uid(), g.id from public.group_members m
    where m.group_id = g.id and m.user_id <> auth.uid() and (g.kind = 'group' or m.user_id = g.owner_id);
  end if;
  return g.id;
end $$;

-- p_user bo'sh bo'lsa o'zi chiqadi; aks holda egasi a'zoni chiqaradi
create or replace function public.leave_group(p_group uuid, p_user uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid := coalesce(p_user, auth.uid()); owner uuid;
begin
  select g.owner_id into owner from public.study_groups g where g.id = p_group;
  if not public.is_active_user() or owner is null or target = owner or (target <> auth.uid() and owner <> auth.uid()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- ketgan odamning to'plamlari guruhda qolmaydi
  delete from public.group_sets gs using public.study_sets s
  where gs.group_id = p_group and s.id = gs.set_id and (s.owner_id = target or gs.added_by = target);
  delete from public.group_members m where m.group_id = p_group and m.user_id = target;
  delete from public.notifications n where n.group_id = p_group and n.user_id = target;
end $$;

create or replace function public.delete_group(p_group uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() or not exists (select 1 from public.study_groups g where g.id = p_group and (g.owner_id = auth.uid() or public.is_admin())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.study_groups g where g.id = p_group;
end $$;

-- faqat o'z to'plami: boshqaning yopiq to'plamini tarqatib bo'lmaydi. Sinfga faqat o'qituvchi qo'shadi.
create or replace function public.add_group_set(p_group uuid, p_set uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare g public.study_groups; added integer;
begin
  select * into g from public.study_groups s where s.id = p_group;
  if g.id is null or not public.is_active_user() or not public.is_group_member(p_group) or (g.kind = 'class' and g.owner_id <> auth.uid())
     or not exists (select 1 from public.study_sets s where s.id = p_set and s.owner_id = auth.uid() and s.status = 'published') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.group_sets x where x.group_id = p_group) >= 200 then
    raise exception 'too many attempts' using errcode = '54000';
  end if;
  insert into public.group_sets (group_id, set_id, added_by) values (p_group, p_set, auth.uid()) on conflict do nothing;
  get diagnostics added = row_count;
  if added > 0 then
    insert into public.notifications (user_id, type, actor_id, group_id, set_id)
    select m.user_id, 'set', auth.uid(), p_group, p_set from public.group_members m where m.group_id = p_group and m.user_id <> auth.uid();
  end if;
end $$;

create or replace function public.remove_group_set(p_group uuid, p_set uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() or not exists (
    select 1 from public.group_sets gs
    join public.study_groups g on g.id = gs.group_id
    join public.study_sets s on s.id = gs.set_id
    where gs.group_id = p_group and gs.set_id = p_set and (g.owner_id = auth.uid() or s.owner_id = auth.uid() or gs.added_by = auth.uid())
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.group_sets gs where gs.group_id = p_group and gs.set_id = p_set;
  delete from public.notifications n where n.group_id = p_group and n.set_id = p_set;
end $$;

-- sinf kodi faqat o'qituvchiga ko'rinadi; guruh kodi hamma a'zoga
create or replace function public.my_groups()
returns table (id uuid, kind text, name text, code text, is_owner boolean, members integer, sets integer)
language sql stable security definer set search_path = '' as $$
  select g.id, g.kind, g.name,
    case when g.owner_id = auth.uid() or g.kind = 'group' then g.code end,
    g.owner_id = auth.uid(),
    (select count(*) from public.group_members x where x.group_id = g.id)::integer,
    (select count(*) from public.group_sets gs join public.study_sets s on s.id = gs.set_id and s.status = 'published' where gs.group_id = g.id)::integer
  from public.study_groups g
  join public.group_members m on m.group_id = g.id and m.user_id = auth.uid()
  where public.is_active_user()
  order by m.joined_at desc
$$;

-- Foydalanuvchi nomi hamma a'zoga; to'liq ism faqat sinf o'qituvchisiga; id faqat egasiga (chiqarish uchun)
create or replace function public.group_people(p_group uuid)
returns table (user_id uuid, username text, full_name text, is_owner boolean)
language sql stable security definer set search_path = '' as $$
  select case when g.owner_id = auth.uid() then p.id end, p.username,
    case when g.kind = 'class' and g.owner_id = auth.uid() then p.full_name end,
    p.id = g.owner_id
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  join public.study_groups g on g.id = m.group_id
  where m.group_id = p_group and public.is_active_user() and public.is_group_member(p_group)
  order by (p.id = g.owner_id) desc, m.joined_at
$$;

create or replace function public.group_content(p_group uuid)
returns table (set_id uuid, title text, owner_username text, cards integer, can_remove boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.title, p.username,
    (select count(*) from public.flashcards c where c.set_id = s.id and c.status = 'active')::integer,
    (s.owner_id = auth.uid() or gs.added_by = auth.uid() or g.owner_id = auth.uid())
  from public.group_sets gs
  join public.study_sets s on s.id = gs.set_id and s.status = 'published'
  join public.study_groups g on g.id = gs.group_id
  left join public.profiles p on p.id = s.owner_id
  where gs.group_id = p_group and public.is_active_user() and public.is_group_member(p_group)
  order by gs.created_at desc
$$;

create or replace function public.group_set_owner(p_set uuid)
returns text language sql stable security definer set search_path = '' as $$
  select p.username from public.study_sets s join public.profiles p on p.id = s.owner_id
  where s.id = p_set and public.in_my_group(p_set)
$$;

-- ---------- bildirishnomalar ----------
create or replace function public.notify_share()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- qayta-qayta ulashib bezovta qilib bo'lmaydi: bir kunda bitta
  if auth.uid() is not null and new.user_id <> auth.uid() and not exists (
    select 1 from public.notifications n
    where n.user_id = new.user_id and n.actor_id = auth.uid() and n.set_id = new.set_id and n.type = 'share' and n.created_at > now() - interval '1 day'
  ) then
    insert into public.notifications (user_id, type, actor_id, set_id) values (new.user_id, 'share', auth.uid(), new.set_id);
  end if;
  return new;
end $$;
drop trigger if exists share_notify on public.study_set_shares;
create trigger share_notify after insert on public.study_set_shares for each row execute function public.notify_share();

create or replace function public.my_notifications()
returns table (id bigint, type text, created_at timestamptz, unread boolean, actor text, group_id uuid, group_name text, set_id uuid, set_title text, message text)
language sql stable security definer set search_path = '' as $$
  select n.id, n.type, n.created_at, n.read_at is null, p.username, n.group_id, g.name, n.set_id,
    case when n.set_id is not null and public.can_view_set(n.set_id) then s.title end,
    n.message
  from public.notifications n
  left join public.profiles p on p.id = n.actor_id
  left join public.study_groups g on g.id = n.group_id
  left join public.study_sets s on s.id = n.set_id
  where n.user_id = auth.uid() and public.is_active_user()
  order by n.created_at desc, n.id desc limit 50
$$;

create or replace function public.unread_count()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.notifications n where n.user_id = auth.uid() and n.read_at is null
$$;

create or replace function public.mark_notifications_read()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications n set read_at = now() where n.user_id = auth.uid() and n.read_at is null;
  delete from public.notifications n where n.user_id = auth.uid() and n.created_at < now() - interval '90 days';
end $$;

-- admin e'loni: hamma faol foydalanuvchiga
create or replace function public.admin_announce(p_message text)
returns integer language plpgsql security definer set search_path = '' as $$
declare sent integer;
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_message, ''))) not between 1 and 500 then raise exception 'invalid result' using errcode = '22023'; end if;
  insert into public.notifications (user_id, type, message)
  select p.id, 'announcement', btrim(p_message) from public.profiles p where p.suspended_at is null and p.deletion_requested_at is null;
  get diagnostics sent = row_count;
  return sent;
end $$;

-- ---------- kim chaqira oladi ----------
revoke execute on function public.is_group_member(uuid), public.in_my_group(uuid), public.create_group(text, text), public.join_group(text),
  public.leave_group(uuid, uuid), public.delete_group(uuid), public.add_group_set(uuid, uuid), public.remove_group_set(uuid, uuid),
  public.my_groups(), public.group_people(uuid), public.group_content(uuid), public.group_set_owner(uuid), public.notify_share(),
  public.my_notifications(), public.unread_count(), public.mark_notifications_read(), public.admin_announce(text)
  from public, anon, authenticated;
-- to'plamlarni o'qish qoidasi mehmon uchun ham tekshiriladi
grant execute on function public.in_my_group(uuid) to anon, authenticated;
grant execute on function public.is_group_member(uuid), public.create_group(text, text), public.join_group(text),
  public.leave_group(uuid, uuid), public.delete_group(uuid), public.add_group_set(uuid, uuid), public.remove_group_set(uuid, uuid),
  public.my_groups(), public.group_people(uuid), public.group_content(uuid), public.group_set_owner(uuid),
  public.my_notifications(), public.unread_count(), public.mark_notifications_read(), public.admin_announce(text)
  to authenticated;
