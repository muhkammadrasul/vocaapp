-- Mehmon qurilmasidan keyin hisobga kirilsa, o'sha tashriflarga hisob biriktiriladi (faqat admin ko'radi).
-- Hisob o'chirilsa, biriktirilgan tashriflar ham o'chadi. Qayta ishga tushirsa bo'ladi.
alter table public.guest_visits add column if not exists user_id uuid references public.profiles (id) on delete cascade;
alter table public.guest_visits add column if not exists linked_at timestamptz;
create index if not exists guest_visits_user_idx on public.guest_visits (user_id);

create or replace function public.link_guest_device(p_device uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_device is null then return; end if;
  update public.guest_visits set user_id = auth.uid(), linked_at = now() where device = p_device and user_id is null;
end $$;

drop function if exists public.admin_guests();
create function public.admin_guests()
returns table (device uuid, kind text, lang text, visits bigint, first_visit timestamptz, last_visit timestamptz, times timestamptz[], guest_mode boolean,
  name text, email text, registered_at timestamptz, linked_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    with d as (
      select g.device as dev, max(g.kind) as k, max(g.lang) as lg, count(*) as n, min(g.visited_at) as first_at, max(g.visited_at) as last_at,
        (array_agg(g.visited_at order by g.visited_at desc))[1:100] as ts, bool_or(g.guest_mode) as gm
      from public.guest_visits g group by g.device
    )
    select d.dev, d.k, d.lg, d.n, d.first_at, d.last_at, d.ts, d.gm,
      coalesce(nullif(p.full_name::text, ''), p.username::text), u.email::text, p.created_at, l.at
    from d
    left join lateral (
      select v.user_id as uid, v.linked_at as at from public.guest_visits v
      where v.device = d.dev and v.user_id is not null order by v.linked_at limit 1
    ) l on true
    left join public.profiles p on p.id = l.uid
    left join auth.users u on u.id = l.uid
    order by d.gm desc, d.last_at desc limit 300;
end $$;

revoke execute on function public.link_guest_device(uuid), public.admin_guests() from public, anon;
grant execute on function public.link_guest_device(uuid), public.admin_guests() to authenticated;
