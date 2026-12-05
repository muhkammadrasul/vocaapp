-- Foydalanuvchining taklif va shikoyatlari. Faqat funksiyalar orqali; o'qiydigani faqat admin.
-- Hisob o'chirilsa, uning xabarlari ham o'chadi. Qayta ishga tushirsa bo'ladi.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('suggestion', 'complaint')),
  message text not null check (char_length(message) between 1 and 2000),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists feedback_user_idx on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.send_feedback(p_kind text, p_message text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.feedback where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too many attempts' using errcode = '54000';
  end if;
  insert into public.feedback (user_id, kind, message) values (auth.uid(), p_kind, btrim(p_message));
end $$;

create or replace function public.admin_feedback()
returns table (id uuid, kind text, message text, created_at timestamptz, name text, email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query
    select f.id, f.kind, f.message, f.created_at, coalesce(nullif(p.full_name::text, ''), p.username::text), u.email::text
    from public.feedback f
    join public.profiles p on p.id = f.user_id
    join auth.users u on u.id = f.user_id
    where f.closed_at is null order by f.created_at desc limit 200;
end $$;

create or replace function public.admin_close_feedback(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.feedback set closed_at = now() where id = p_id;
end $$;

revoke execute on function public.send_feedback(text, text), public.admin_feedback(), public.admin_close_feedback(uuid) from public, anon;
grant execute on function public.send_feedback(text, text), public.admin_feedback(), public.admin_close_feedback(uuid) to authenticated;
