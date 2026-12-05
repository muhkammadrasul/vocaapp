-- Ro'yxatdan o'tmagan tashriflar: shaxs aniqlanmaydi. Faqat qurilmaning tasodifiy kodi, turi, tili va vaqt.
-- IP manzil yoki ism saqlanmaydi. Faqat admin ko'radi. Qayta ishga tushirsa bo'ladi.
create table if not exists public.guest_visits (
  id bigint generated always as identity primary key,
  device uuid not null,
  kind text not null,
  lang text not null,
  visited_at timestamptz not null default now()
);
create index if not exists guest_visits_device_idx on public.guest_visits (device, visited_at desc);
create index if not exists guest_visits_time_idx on public.guest_visits (visited_at);
alter table public.guest_visits enable row level security;
revoke all on public.guest_visits from anon, authenticated;

create or replace function public.record_guest_visit(p_device uuid, p_kind text, p_lang text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_device is null or auth.uid() is not null then return; end if;
  if exists (select 1 from public.guest_visits where device = p_device and visited_at > now() - interval '30 minutes') then return; end if;
  -- hamma uchun umumiy cheklov: kimdir sun'iy so'rov yog'dirsa, baza to'lib ketmasin
  if (select count(*) from public.guest_visits where visited_at > now() - interval '1 hour') >= 500 then return; end if;
  delete from public.guest_visits where visited_at < now() - interval '180 days';
  insert into public.guest_visits (device, kind, lang)
  values (p_device, case when p_kind in ('phone', 'tablet', 'computer') then p_kind else 'computer' end, left(coalesce(p_lang, ''), 5));
end $$;

create or replace function public.admin_guests()
returns table (device uuid, kind text, lang text, visits bigint, first_visit timestamptz, last_visit timestamptz, times timestamptz[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select g.device, max(g.kind), max(g.lang), count(*), min(g.visited_at), max(g.visited_at),
      (array_agg(g.visited_at order by g.visited_at desc))[1:100]
    from public.guest_visits g group by g.device order by max(g.visited_at) desc limit 300;
end $$;

revoke execute on function public.record_guest_visit(uuid, text, text), public.admin_guests() from public;
grant execute on function public.record_guest_visit(uuid, text, text) to anon, authenticated;
revoke execute on function public.admin_guests() from anon;
grant execute on function public.admin_guests() to authenticated;
