-- Foydalanuvchi nomi bo'yicha ulashish. Boshqalarning profili yopiq bo'lgani uchun nom server tomonda qidiriladi.
-- Qayta ishga tushirsa bo'ladi.

create or replace function public.share_set(p_set uuid, p_username text, p_can_copy boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not (public.is_active_user() and (public.is_set_owner(p_set) or public.can_manage_set(p_set))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- foydalanuvchi nomlarini sinab ko'rishni cheklash
  if (select count(*) from public.audit_logs where actor_id = auth.uid() and action = 'set.share' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'too many attempts, try again later' using errcode = '54000';
  end if;
  insert into public.audit_logs (actor_id, action, target_type, target_id) values (auth.uid(), 'set.share', 'study_set', p_set::text);
  select id into target from public.profiles
  where username = lower(trim(both ' @' from p_username)) and suspended_at is null and deletion_requested_at is null;
  -- xato tashlansa yuqoridagi yozuv ham bekor bo'ladi, shuning uchun jim qaytiladi va natija set_shares() da ko'rinadi
  if target is null or target = auth.uid() or exists (select 1 from public.study_sets where id = p_set and owner_id = target) then return; end if;
  insert into public.study_set_shares (set_id, user_id, can_study, can_copy) values (p_set, target, true, p_can_copy)
  on conflict (set_id, user_id) do update set can_copy = excluded.can_copy;
end $$;

create or replace function public.set_shares(p_set uuid)
returns table (user_id uuid, username text, can_copy boolean) language sql stable security definer set search_path = '' as $$
  select h.user_id, p.username, h.can_copy
  from public.study_set_shares h join public.profiles p on p.id = h.user_id
  where h.set_id = p_set and public.is_active_user() and (public.is_set_owner(p_set) or public.can_manage_set(p_set))
  order by h.created_at
$$;

create or replace function public.shared_with_me()
returns table (set_id uuid, owner_username text, can_copy boolean) language sql stable security definer set search_path = '' as $$
  select h.set_id, p.username, h.can_copy
  from public.study_set_shares h
  join public.study_sets s on s.id = h.set_id and s.status = 'published'
  join public.profiles p on p.id = s.owner_id
  where h.user_id = auth.uid() and public.is_active_user()
  order by h.created_at desc
$$;

revoke execute on function public.share_set(uuid, text, boolean), public.set_shares(uuid), public.shared_with_me() from public, anon;
grant execute on function public.share_set(uuid, text, boolean), public.set_shares(uuid), public.shared_with_me() to authenticated;
