-- Mehmon rejimidan foydalangan qurilmalarni admin alohida ko'radi. Shaxs aniqlanmaydi. Qayta ishga tushirsa bo'ladi.
alter table public.guest_visits add column if not exists guest_mode boolean not null default false;

create or replace function public.record_guest_mode(p_device uuid, p_kind text, p_lang text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_device is null or auth.uid() is not null then return; end if;
  perform public.record_guest_visit(p_device, p_kind, p_lang);
  update public.guest_visits set guest_mode = true where device = p_device and not guest_mode;
end $$;

drop function if exists public.admin_guests();
create function public.admin_guests()
returns table (device uuid, kind text, lang text, visits bigint, first_visit timestamptz, last_visit timestamptz, times timestamptz[], guest_mode boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select g.device, max(g.kind), max(g.lang), count(*), min(g.visited_at), max(g.visited_at),
      (array_agg(g.visited_at order by g.visited_at desc))[1:100], bool_or(g.guest_mode)
    from public.guest_visits g group by g.device
    order by bool_or(g.guest_mode) desc, max(g.visited_at) desc limit 300;
end $$;

revoke execute on function public.record_guest_mode(uuid, text, text), public.admin_guests() from public, anon;
grant execute on function public.record_guest_mode(uuid, text, text) to anon, authenticated;
grant execute on function public.admin_guests() to authenticated;
