-- 2 bosqichli tekshiruv (TOTP) server tomonda: uni yoqqan foydalanuvchi kodni kiritmaguncha (aal2)
-- shaxsiy ma'lumotni o'qiy ham, yoza ham olmaydi. Yoqmaganlarga ta'sir qilmaydi.
-- Qayta ishga tushirsa bo'ladi.

create or replace function public.mfa_ok()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified')
$$;
revoke execute on function public.mfa_ok() from public;
grant execute on function public.mfa_ok() to anon, authenticated;

-- yozuvchi funksiyalar shu tekshiruvdan o'tadi
create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.mfa_ok()
    and exists (select 1 from public.profiles where id = auth.uid() and suspended_at is null and deletion_requested_at is null)
$$;

create or replace function public.request_account_deletion(p_delete_public_sets boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.mfa_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.profiles set deletion_requested_at = now(), delete_public_sets = p_delete_public_sets where id = auth.uid();
  insert into public.audit_logs (actor_id, action, target_type, target_id) values (auth.uid(), 'account.deletion_requested', 'user', auth.uid()::text);
end $$;

create or replace function public.cancel_account_deletion()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.mfa_ok() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.profiles set deletion_requested_at = null, delete_public_sets = null where id = auth.uid();
end $$;

-- qo'shimcha (cheklovchi) qoida: mavjud ruxsatlar ustiga qo'shiladi
do $$
declare t text;
begin
  foreach t in array array[
    'profiles', 'user_roles', 'role_permissions', 'study_sets', 'flashcards', 'study_set_versions', 'version_cards',
    'study_set_shares', 'folders', 'user_sets', 'folder_shortcuts', 'user_card_progress', 'study_attempts',
    'moderation_reports', 'audit_logs'
  ] loop
    execute format('drop policy if exists mfa_required on public.%I', t);
    execute format('create policy mfa_required on public.%I as restrictive for all to authenticated using (public.mfa_ok()) with check (public.mfa_ok())', t);
  end loop;
end $$;

drop policy if exists mfa_required on storage.objects;
create policy mfa_required on storage.objects as restrictive for all to authenticated
  using (bucket_id not in ('set-media', 'avatars') or public.mfa_ok())
  with check (bucket_id not in ('set-media', 'avatars') or public.mfa_ok());
