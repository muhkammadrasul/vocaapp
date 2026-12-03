-- VocaApp: rollar, qatorlar darajasidagi himoya (RLS) va server funksiyalari.

-- ---------- yordamchi funksiyalar (RLS ichida rekursiyasiz ishlashi uchun security definer) ----------

-- O'qituvchi va admin huquqlari faqat ikki bosqichli tekshiruv (aal2) bilan ishlaydi.
create or replace function public.has_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role = p_role and r.status = 'active' and p.suspended_at is null
  ) and (p_role = 'student' or coalesce(auth.jwt() ->> 'aal', '') = 'aal2')
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role('admin')
$$;

create or replace function public.has_permission(p_permission text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.role_permissions rp where rp.permission = p_permission and public.has_role(rp.role))
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and suspended_at is null and deletion_requested_at is null)
$$;

create or replace function public.is_set_owner(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.study_sets where id = p_set and owner_id = auth.uid())
$$;

create or replace function public.can_view_set(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.study_sets s
    where s.id = p_set and (
      s.owner_id = auth.uid()
      or (s.visibility = 'public' and s.status = 'published')
      or (s.status in ('published', 'archived') and exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid()))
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
    )
  )
$$;

create or replace function public.can_edit_set(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1 from public.study_sets s
    where s.id = p_set and (
      s.owner_id = auth.uid()
      or (s.status <> 'deleted' and exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid() and h.can_edit))
    )
  )
$$;

create or replace function public.can_manage_set(p_set uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_active_user() and exists (
    select 1 from public.study_sets s
    where s.id = p_set and (
      s.owner_id = auth.uid()
      or exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid() and h.can_manage)
    )
  )
$$;

-- ---------- yangi foydalanuvchi ----------
-- Ro'yxatdan o'tishda faqat o'quvchi (va xohlasa tasdiq kutadigan o'qituvchi) bo'lish mumkin. Admin hech qachon.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  base text;
  name text;
begin
  base := lower(coalesce(new.raw_user_meta_data ->> 'username', split_part(coalesce(new.email, ''), '@', 1)));
  base := left(regexp_replace(base, '[^a-z0-9_]', '', 'g'), 24);
  if char_length(base) < 3 then base := 'user'; end if;
  name := base;
  while exists (select 1 from public.profiles where username = name) loop
    name := base || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 5);
  end loop;

  insert into public.profiles (id, username, full_name, language)
  values (
    new.id,
    name,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 120),
    case when new.raw_user_meta_data ->> 'language' in ('en', 'uz', 'ru') then new.raw_user_meta_data ->> 'language' else 'en' end
  );
  insert into public.user_roles (user_id, role) values (new.id, 'student');
  if new.raw_user_meta_data ->> 'requested_role' = 'teacher' then
    insert into public.user_roles (user_id, role, status) values (new.id, 'teacher', 'pending');
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- himoya triggerlari ----------
-- Hisob o'chirilganda: shaxsiy to'plamlar o'chadi; ommaviylari faqat foydalanuvchi qoldirishni tanlagan bo'lsa qoladi.
create or replace function public.before_profile_delete()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.study_sets
  where owner_id = old.id and (visibility <> 'public' or status <> 'published' or coalesce(old.delete_public_sets, true));
  return old;
end $$;
create trigger profiles_before_delete before delete on public.profiles for each row execute function public.before_profile_delete();

-- To'g'ridan-to'g'ri so'rovda (authenticated) egalik, ko'rinish va o'chirishni cheklaydi.
-- Server funksiyalari (security definer) ichida current_user boshqa bo'lgani uchun ularga ta'sir qilmaydi.
create or replace function public.guard_study_set()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.version := 0;
    else
      if new.owner_id is distinct from old.owner_id then
        raise exception 'ownership can only be changed with transfer_set()' using errcode = '42501';
      end if;
      if (new.status = 'deleted') <> (old.status = 'deleted') and not (coalesce(old.owner_id = auth.uid(), false) or public.is_admin()) then
        raise exception 'only the owner can delete or restore' using errcode = '42501';
      end if;
      -- ko'rinish, holat va nusxa ruxsati: boshqarish huquqi
      if (new.visibility, new.status, new.allow_copy) is distinct from (old.visibility, old.status, old.allow_copy)
         and not (public.can_manage_set(old.id) or public.is_admin()) then
        raise exception 'not allowed to change visibility, status or copying' using errcode = '42501';
      end if;
      -- mazmun: tahrirlash huquqi
      if (new.title, new.description, new.cover_path, new.term_lang, new.def_lang, new.level, new.category, new.tags)
         is distinct from (old.title, old.description, old.cover_path, old.term_lang, old.def_lang, old.level, old.category, old.tags)
         and not (public.can_edit_set(old.id) or public.is_admin()) then
        raise exception 'not allowed to edit this set' using errcode = '42501';
      end if;
      new.version := old.version;
      new.created_at := old.created_at;
      new.published_at := old.published_at;
    end if;
  end if;
  if new.status = 'deleted' then
    new.deleted_at := coalesce(new.deleted_at, now());
  else
    new.deleted_at := null;
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end $$;
create trigger study_sets_guard before insert or update on public.study_sets for each row execute function public.guard_study_set();

create or replace function public.audit_role_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'role.' || lower(tg_op), 'user', r.user_id::text, jsonb_build_object('role', r.role, 'status', r.status));
  return r;
end $$;
create trigger user_roles_audit after insert or update or delete on public.user_roles for each row execute function public.audit_role_change();

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.study_sets enable row level security;
alter table public.flashcards enable row level security;
alter table public.study_set_versions enable row level security;
alter table public.version_cards enable row level security;
alter table public.study_set_shares enable row level security;
alter table public.folders enable row level security;
alter table public.user_sets enable row level security;
alter table public.folder_shortcuts enable row level security;
alter table public.user_card_progress enable row level security;
alter table public.study_attempts enable row level security;
alter table public.moderation_reports enable row level security;
alter table public.audit_logs enable row level security;

-- profil: faqat o'zi va admin. Boshqalarga faqat "creators" ko'rinishi.
create policy profiles_select on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy profiles_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, full_name, bio, avatar_path, cover_path, accent_color, language, theme, profile_visibility, leaderboard_opt_in)
  on public.profiles to authenticated;

-- Ommaviy to'plam muallifi: faqat foydalanuvchi nomi va rasm (ism va email emas).
create view public.creators as
  select p.id, p.username, p.avatar_path
  from public.profiles p
  where p.suspended_at is null and (
    p.profile_visibility = 'public'
    or exists (select 1 from public.study_sets s where s.owner_id = p.id and s.visibility = 'public' and s.status = 'published')
  );
revoke all on public.creators from anon, authenticated;
grant select on public.creators to anon, authenticated;

-- rollar: o'ziniki ko'rinadi. Admin o'qituvchi/o'quvchi rolini boshqaradi; admin roli faqat serverdan (SQL).
create policy roles_select on public.user_roles for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy roles_admin_insert on public.user_roles for insert to authenticated with check (public.is_admin() and role <> 'admin');
create policy roles_admin_update on public.user_roles for update to authenticated
  using (public.is_admin() and role <> 'admin') with check (public.is_admin() and role <> 'admin');
create policy roles_admin_delete on public.user_roles for delete to authenticated using (public.is_admin() and role <> 'admin');
create policy permissions_read on public.role_permissions for select to authenticated using (true);
revoke insert, update, delete on public.role_permissions from anon, authenticated;

-- to'plamlar
create policy sets_select on public.study_sets for select using (
  owner_id = auth.uid()
  or (visibility = 'public' and status = 'published')
  or (status in ('published', 'archived') and exists (select 1 from public.study_set_shares h where h.set_id = study_sets.id and h.user_id = auth.uid()))
  or public.is_admin()
);
create policy sets_insert on public.study_sets for insert to authenticated
  with check (owner_id = auth.uid() and status <> 'deleted' and public.is_active_user());
-- qaysi ustunni kim o'zgartira olishi guard_study_set() da
create policy sets_update on public.study_sets for update to authenticated
  using (public.can_edit_set(id) or public.can_manage_set(id) or public.is_admin())
  with check (true);
-- butunlay o'chirish faqat "o'chirilganlar"dan
create policy sets_delete on public.study_sets for delete to authenticated
  using ((owner_id = auth.uid() and status = 'deleted') or public.is_admin());

create policy cards_select on public.flashcards for select using (
  exists (select 1 from public.study_sets s where s.id = flashcards.set_id)
  and (status = 'active' or public.can_edit_set(set_id) or public.is_admin())
);
create policy cards_insert on public.flashcards for insert to authenticated with check (public.can_edit_set(set_id));
create policy cards_update on public.flashcards for update to authenticated
  using (public.can_edit_set(set_id) or public.is_admin()) with check (public.can_edit_set(set_id) or public.is_admin());
create policy cards_delete on public.flashcards for delete to authenticated using (public.can_edit_set(set_id) or public.is_admin());

-- versiyalar: o'qish to'plam bilan bir xil, yozish faqat snapshot_set() orqali
create policy versions_select on public.study_set_versions for select
  using (exists (select 1 from public.study_sets s where s.id = study_set_versions.set_id));
create policy version_cards_select on public.version_cards for select
  using (exists (select 1 from public.study_set_versions v where v.id = version_cards.version_id));
revoke insert, update, delete on public.study_set_versions, public.version_cards from anon, authenticated;

-- ulashish: tahrirlash va boshqarish huquqini faqat egasi bera oladi
create policy shares_select on public.study_set_shares for select to authenticated using (user_id = auth.uid() or public.can_manage_set(set_id));
create policy shares_insert on public.study_set_shares for insert to authenticated
  with check (public.is_set_owner(set_id) or (public.can_manage_set(set_id) and not can_edit and not can_manage));
create policy shares_update on public.study_set_shares for update to authenticated
  using (public.is_set_owner(set_id) or (public.can_manage_set(set_id) and not can_edit and not can_manage))
  with check (public.is_set_owner(set_id) or (public.can_manage_set(set_id) and not can_edit and not can_manage));
create policy shares_delete on public.study_set_shares for delete to authenticated
  using (user_id = auth.uid() or public.is_set_owner(set_id) or (public.can_manage_set(set_id) and not can_edit and not can_manage));

-- shaxsiy ma'lumotlar: faqat egasi
create policy folders_own on public.folders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_active_user());
create policy user_sets_own on public.user_sets for all to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.study_sets s where s.id = user_sets.set_id)
    and (folder_id is null or exists (select 1 from public.folders f where f.id = user_sets.folder_id and f.user_id = auth.uid()))
  );
create policy shortcuts_own on public.folder_shortcuts for all to authenticated
  using (exists (select 1 from public.folders f where f.id = folder_shortcuts.folder_id and f.user_id = auth.uid()))
  with check (
    exists (select 1 from public.folders f where f.id = folder_shortcuts.folder_id and f.user_id = auth.uid())
    and exists (select 1 from public.study_sets s where s.id = folder_shortcuts.set_id)
  );
create policy progress_own on public.user_card_progress for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.flashcards c where c.id = user_card_progress.card_id));

create policy attempts_select on public.study_attempts for select to authenticated using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.study_attempts from anon, authenticated;

create policy reports_select on public.moderation_reports for select to authenticated using (reporter_id = auth.uid() or public.is_admin());
create policy reports_insert on public.moderation_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and exists (select 1 from public.study_sets s where s.id = moderation_reports.set_id));
create policy reports_admin_update on public.moderation_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy audit_admin_read on public.audit_logs for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.audit_logs from anon, authenticated;

-- ---------- server funksiyalari ----------

create or replace function public.apply_teacher()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.user_roles (user_id, role, status) values (auth.uid(), 'teacher', 'pending')
  on conflict (user_id, role) do nothing;
end $$;

-- Joriy kartalardan yangi versiya
create or replace function public.snapshot_set(p_set uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare v integer; vid uuid;
begin
  if not public.can_edit_set(p_set) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.study_sets set version = version + 1 where id = p_set returning version into v;
  insert into public.study_set_versions (set_id, version, title, description, created_by)
  select id, v, title, description, auth.uid() from public.study_sets where id = p_set returning id into vid;
  insert into public.version_cards (version_id, card_id, position, term, definition, example)
  select vid, id, position, term, definition, example from public.flashcards where set_id = p_set and status = 'active';
  return v;
end $$;

-- To'plam va kartalarni bitta amalda saqlaydi (chala saqlanib qolmaydi). RLS to'liq amal qiladi.
create or replace function public.save_study_set(p jsonb)
returns integer language plpgsql security invoker set search_path = '' as $$
declare
  sid uuid := (p ->> 'id')::uuid;
  card jsonb;
  n integer := 0;
  kept uuid[] := '{}';
  cid uuid;
begin
  if jsonb_array_length(coalesce(p -> 'cards', '[]')) > 2000 then raise exception 'too many cards'; end if;
  if exists (select 1 from public.study_sets where id = sid) then
    update public.study_sets set
      title = coalesce(p ->> 'title', title), description = coalesce(p ->> 'description', ''),
      cover_path = p ->> 'cover_path', term_lang = coalesce(p ->> 'term_lang', term_lang), def_lang = coalesce(p ->> 'def_lang', def_lang),
      level = p ->> 'level', category = p ->> 'category',
      tags = array(select jsonb_array_elements_text(coalesce(p -> 'tags', '[]'))),
      visibility = coalesce(p ->> 'visibility', visibility), status = coalesce(p ->> 'status', status),
      allow_copy = coalesce((p ->> 'allow_copy')::boolean, allow_copy)
    where id = sid;
    if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  else
    insert into public.study_sets (id, owner_id, title, description, cover_path, term_lang, def_lang, level, category, tags, visibility, status, allow_copy)
    values (sid, auth.uid(), coalesce(p ->> 'title', ''), coalesce(p ->> 'description', ''), p ->> 'cover_path',
      coalesce(p ->> 'term_lang', 'en-US'), coalesce(p ->> 'def_lang', 'uz-UZ'), p ->> 'level', p ->> 'category',
      array(select jsonb_array_elements_text(coalesce(p -> 'tags', '[]'))),
      coalesce(p ->> 'visibility', 'private'), coalesce(p ->> 'status', 'published'), coalesce((p ->> 'allow_copy')::boolean, true));
  end if;

  for card in select * from jsonb_array_elements(coalesce(p -> 'cards', '[]')) loop
    cid := (card ->> 'id')::uuid;
    kept := kept || cid;
    update public.flashcards set
      position = n, term = coalesce(card ->> 'term', ''), definition = coalesce(card ->> 'definition', ''),
      example = card ->> 'example', image_path = card ->> 'image_path', status = 'active', deleted_at = null
    where id = cid and set_id = sid;
    if not found then
      -- boshqa to'plamning kartasi bo'lsa, kalit takrorlanadi va butun saqlash bekor bo'ladi
      insert into public.flashcards (id, set_id, position, term, definition, example, image_path)
      values (cid, sid, n, coalesce(card ->> 'term', ''), coalesce(card ->> 'definition', ''), card ->> 'example', card ->> 'image_path');
    end if;
    n := n + 1;
  end loop;

  update public.flashcards set status = 'deleted', deleted_at = now()
  where set_id = sid and status = 'active' and not (id = any (kept));

  return public.snapshot_set(sid);
end $$;

-- Mustaqil nusxa (asl to'plamni tahrirlash huquqini bermaydi)
create or replace function public.copy_set(p_set uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare new_id uuid := gen_random_uuid(); src public.study_sets;
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into src from public.study_sets s where s.id = p_set and (
    s.owner_id = auth.uid()
    or (s.visibility = 'public' and s.status = 'published' and s.allow_copy)
    or (s.status = 'published' and exists (select 1 from public.study_set_shares h where h.set_id = s.id and h.user_id = auth.uid() and h.can_copy))
  );
  if not found then raise exception 'copying is not allowed' using errcode = '42501'; end if;
  insert into public.study_sets (id, owner_id, title, description, term_lang, def_lang, level, category, tags)
  values (new_id, auth.uid(), left(src.title || ' (copy)', 200), src.description, src.term_lang, src.def_lang, src.level, src.category, src.tags);
  insert into public.flashcards (set_id, position, term, definition, example)
  select new_id, position, term, definition, example from public.flashcards where set_id = p_set and status = 'active';
  return new_id;
end $$;

create or replace function public.transfer_set(p_set uuid, p_username text)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not (public.is_active_user() and public.is_set_owner(p_set)) then raise exception 'not allowed' using errcode = '42501'; end if;
  select id into target from public.profiles where username = lower(p_username) and suspended_at is null and deletion_requested_at is null;
  if target is null then raise exception 'user not found'; end if;
  delete from public.study_set_shares where set_id = p_set and user_id = target;
  update public.study_sets set owner_id = target where id = p_set;
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'set.transfer', 'study_set', p_set::text, jsonb_build_object('to', target));
end $$;

-- Natijani qabul qilish: qayta yuborish takror yozmaydi, imkonsiz qiymat rad etiladi, shubhalisi belgilanadi.
create or replace function public.submit_attempt(
  p_id uuid, p_set uuid, p_mode text, p_score integer, p_max_score integer, p_correct integer, p_wrong integer,
  p_duration_ms integer, p_pairs integer default null, p_completed_at timestamptz default now()
)
returns text language plpgsql security definer set search_path = '' as $$
declare existing public.study_attempts; verdict text := 'ok';
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into existing from public.study_attempts where id = p_id;
  if found then
    if existing.user_id <> auth.uid() then raise exception 'not allowed' using errcode = '42501'; end if;
    return existing.status;
  end if;
  if not public.can_study_set(p_set) then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_score < 0 or p_max_score < 0 or p_score > p_max_score or p_max_score > 6000
     or p_correct < 0 or p_wrong < 0 or p_correct + p_wrong > 2000
     or p_duration_ms < 0 or p_duration_ms > 86400000
     or p_completed_at > now() + interval '5 minutes' or p_completed_at < now() - interval '60 days' then
    raise exception 'invalid result' using errcode = '22023';
  end if;
  if (select count(*) from public.study_attempts where user_id = auth.uid() and created_at > now() - interval '1 minute') >= 30 then
    raise exception 'too many attempts, try again later' using errcode = '54000';
  end if;
  if (p_mode = 'match' and p_duration_ms < coalesce(p_pairs, 6) * 600) or (p_mode = 'test' and p_correct > 0 and p_duration_ms < p_correct * 700) then
    verdict := 'suspicious';
  end if;
  insert into public.study_attempts (id, user_id, set_id, set_version, mode, score, max_score, correct, wrong, duration_ms, pairs, status, completed_at)
  select p_id, auth.uid(), s.id, s.version, p_mode, p_score, p_max_score, p_correct, p_wrong, p_duration_ms, p_pairs, verdict, p_completed_at
  from public.study_sets s where s.id = p_set;
  return verdict;
end $$;

create or replace function public.request_account_deletion(p_delete_public_sets boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.profiles set deletion_requested_at = now(), delete_public_sets = p_delete_public_sets where id = auth.uid();
  insert into public.audit_logs (actor_id, action, target_type, target_id) values (auth.uid(), 'account.deletion_requested', 'user', auth.uid()::text);
end $$;

create or replace function public.cancel_account_deletion()
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set deletion_requested_at = null, delete_public_sets = null where id = auth.uid();
end $$;

create or replace function public.admin_set_suspended(p_user uuid, p_suspended boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot suspend yourself'; end if;
  update public.profiles set suspended_at = case when p_suspended then now() end where id = p_user;
  insert into public.audit_logs (actor_id, action, target_type, target_id)
  values (auth.uid(), case when p_suspended then 'user.suspend' else 'user.reactivate' end, 'user', p_user::text);
end $$;

-- Kunlik tozalash (faqat server, masalan pg_cron): 30 kundan eski o'chirilganlar
create or replace function public.purge_expired()
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.flashcards where status = 'deleted' and deleted_at < now() - interval '30 days';
  delete from public.study_sets where status = 'deleted' and deleted_at < now() - interval '30 days';
  delete from auth.users where id in (select id from public.profiles where deletion_requested_at < now() - interval '30 days');
end $$;

-- ---------- funksiyalarni kim chaqira oladi ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.has_role(text), public.is_admin(), public.has_permission(text), public.is_active_user(), public.is_set_owner(uuid),
  public.can_view_set(uuid), public.can_study_set(uuid), public.can_edit_set(uuid), public.can_manage_set(uuid)
  to anon, authenticated;
grant execute on function
  public.apply_teacher(), public.snapshot_set(uuid), public.save_study_set(jsonb), public.copy_set(uuid), public.transfer_set(uuid, text),
  public.submit_attempt(uuid, uuid, text, integer, integer, integer, integer, integer, integer, timestamptz),
  public.request_account_deletion(boolean), public.cancel_account_deletion(), public.admin_set_suspended(uuid, boolean)
  to authenticated;
grant execute on function public.purge_expired() to service_role;
