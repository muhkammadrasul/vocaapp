-- Ommaviy to'plam muallifining rasmi (Google akkauntidagi). Faqat ommaviy mualliflar ko'rinadi, email berilmaydi.
create or replace view public.creators as
  select p.id, p.username, p.avatar_path,
    coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture') as photo
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.suspended_at is null and (
    p.profile_visibility = 'public'
    or exists (select 1 from public.study_sets s where s.owner_id = p.id and s.visibility = 'public' and s.status = 'published')
  );
revoke all on public.creators from anon, authenticated;
grant select on public.creators to anon, authenticated;
