-- Tashriflar: hisob bo'yicha. Faqat admin ko'radi. Qayta ishga tushirsa bo'ladi.
create table if not exists public.visits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  visited_at timestamptz not null default now()
);
create index if not exists visits_user_idx on public.visits (user_id, visited_at desc);
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated;

-- 30 daqiqa ichidagi qayta ochishlar bitta tashrif sanaladi
create or replace function public.record_visit()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then return; end if;
  if exists (select 1 from public.visits where user_id = auth.uid() and visited_at > now() - interval '30 minutes') then return; end if;
  insert into public.visits (user_id) values (auth.uid());
end $$;

create or replace function public.admin_visitors()
returns table (user_id uuid, email text, username text, full_name text, visits bigint, first_visit timestamptz, last_visit timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select p.id, u.email::text, p.username, p.full_name, count(v.id), min(v.visited_at), max(v.visited_at)
    from public.profiles p join auth.users u on u.id = p.id left join public.visits v on v.user_id = p.id
    group by p.id, u.email, p.username, p.full_name
    order by max(v.visited_at) desc nulls last;
end $$;

create or replace function public.admin_user_visits(p_user uuid)
returns table (visited_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select v.visited_at from public.visits v where v.user_id = p_user order by v.visited_at desc limit 200;
end $$;

revoke execute on function public.record_visit(), public.admin_visitors(), public.admin_user_visits(uuid) from public, anon;
grant execute on function public.record_visit(), public.admin_visitors(), public.admin_user_visits(uuid) to authenticated;
