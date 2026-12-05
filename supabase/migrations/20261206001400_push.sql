-- Push bildirishnomalar: ilova yopiq bo'lsa ham telefonga/kompyuterga xabar.
-- Bildirishnoma yozilganda (ulashish, a'zo, to'plam, e'lon, takrorlash eslatmasi) baza Vercel'dagi /api/push ga
-- so'rov yuboradi (pg_net), u esa brauzerlarning push xizmatiga jo'natadi. Manzil va maxfiy kalit
-- private.push_config da: uni alohida skript (repoda emas) yozadi. Qayta ishga tushirsa bo'ladi.

do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net yoqilmadi: push yuborilmaydi';
end $$;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.push_config (
  id boolean primary key default true check (id),
  url text not null,
  secret text not null check (char_length(secret) >= 32)
);
revoke all on private.push_config from public, anon, authenticated;

-- Qurilmaning push manzili: faqat funksiyalar orqali; hisob o'chsa o'chadi
create table if not exists public.push_subscriptions (
  endpoint text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 1 and 200),
  auth text not null check (char_length(auth) between 1 and 100),
  lang text not null default 'en' check (lang in ('en', 'uz', 'ru')),
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;

-- takrorlash eslatmasi faqat push uchun (ilova ichida o'z qurilmasida hisoblanadi)
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('share', 'member', 'set', 'announcement', 'review'));

create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_active_user() then raise exception 'not allowed' using errcode = '42501'; end if;
  -- boshqa hisobdan qolgan bo'lsa, endi shu hisobniki
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, lang)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, case when p_lang in ('uz', 'ru') then p_lang else 'en' end)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang;
  -- bitta hisobga ko'pi bilan 10 ta qurilma
  delete from public.push_subscriptions s where s.user_id = auth.uid() and s.endpoint not in (
    select x.endpoint from public.push_subscriptions x where x.user_id = auth.uid() order by x.created_at desc limit 10
  );
end $$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id = auth.uid();
end $$;

-- push xizmati "bu manzil endi yo'q" desa, server shu funksiya bilan o'chiradi (maxfiy kalit bilan)
create or replace function public.push_gone(p_secret text, p_endpoints text[])
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_secret is null or not exists (select 1 from private.push_config c where c.secret = p_secret) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.push_subscriptions s where s.endpoint = any (p_endpoints);
end $$;

-- xabar matni foydalanuvchi tilida
create or replace function public.push_message(p_note public.notifications, p_lang text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  l text := case when p_lang in ('uz', 'ru') then p_lang else 'en' end;
  who text := coalesce((select '@' || p.username from public.profiles p where p.id = p_note.actor_id), '');
  grp text := coalesce((select g.name from public.study_groups g where g.id = p_note.group_id), '');
  st text := coalesce((select s.title from public.study_sets s where s.id = p_note.set_id), '');
  msg text;
  url text := '/notifications';
begin
  if p_note.type = 'share' then
    msg := case l when 'uz' then who || ' sizga “' || st || '” to‘plamini ulashdi' when 'ru' then who || ' поделился с вами набором «' || st || '»' else who || ' shared the set “' || st || '” with you' end;
    url := '/set?id=' || p_note.set_id;
  elsif p_note.type = 'member' then
    msg := case l when 'uz' then who || ' “' || grp || '”ga qo‘shildi' when 'ru' then who || ' вступил в «' || grp || '»' else who || ' joined “' || grp || '”' end;
    url := '/group?id=' || p_note.group_id;
  elsif p_note.type = 'set' then
    msg := case l when 'uz' then who || ' “' || grp || '”ga “' || st || '” to‘plamini qo‘shdi' when 'ru' then who || ' добавил набор «' || st || '» в «' || grp || '»' else who || ' added the set “' || st || '” to “' || grp || '”' end;
    url := '/group?id=' || p_note.group_id;
  elsif p_note.type = 'review' then
    msg := case l when 'uz' then p_note.message || ' ta so‘zni takrorlash vaqti keldi' when 'ru' then 'Пора повторить слова: ' || p_note.message else p_note.message || ' words are due for review' end;
    url := '/';
  else
    msg := coalesce(p_note.message, '');
  end if;
  return jsonb_build_object('title', 'VocaApp', 'body', left(msg, 300), 'url', url, 'tag', p_note.type || coalesce(':' || p_note.group_id::text, ''));
end $$;

create or replace function public.push_notify()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cfg private.push_config; msgs jsonb;
begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'net' and p.proname = 'http_post') then return new; end if;
  select * into cfg from private.push_config limit 1;
  if cfg.url is null then return new; end if;
  select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth) || public.push_message(new, s.lang))
    into msgs from public.push_subscriptions s where s.user_id = new.user_id;
  if msgs is null then return new; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3)'
    using cfg.url, jsonb_build_object('messages', msgs), jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || cfg.secret);
  return new;
exception when others then
  -- push ishlamasa ham bildirishnoma saqlanadi
  return new;
end $$;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications for each row execute function public.push_notify();

-- Kunlik eslatma (pg_cron chaqiradi): takrorlanadigan so'zi bor va push yoqqan foydalanuvchilarga, sutkada bir marta
create or replace function public.queue_review_reminders()
returns integer language plpgsql security definer set search_path = '' as $$
declare sent integer;
begin
  insert into public.notifications (user_id, type, message)
  select p.user_id, 'review', count(*)::text
  from public.user_card_progress p
  join public.flashcards c on c.id = p.card_id and c.status = 'active'
  join public.study_sets s on s.id = c.set_id and s.status <> 'deleted'
  where p.next_review <= now() and p.right_count + p.wrong_count > 0
    and exists (select 1 from public.push_subscriptions x where x.user_id = p.user_id)
    and not exists (select 1 from public.notifications n where n.user_id = p.user_id and n.type = 'review' and n.created_at > now() - interval '20 hours')
  group by p.user_id;
  get diagnostics sent = row_count;
  delete from public.notifications n where n.type = 'review' and n.created_at < now() - interval '7 days';
  return sent;
end $$;

-- ilova ichidagi ro'yxatda eslatmalar ko'rinmaydi (u yerda shu qurilmadagi ro'yxat bor)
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
  where n.user_id = auth.uid() and n.type <> 'review' and public.is_active_user()
  order by n.created_at desc, n.id desc limit 50
$$;

create or replace function public.unread_count()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.notifications n where n.user_id = auth.uid() and n.read_at is null and n.type <> 'review'
$$;

revoke execute on function public.save_push_subscription(text, text, text, text), public.delete_push_subscription(text), public.push_gone(text, text[]),
  public.push_message(public.notifications, text), public.push_notify(), public.queue_review_reminders()
  from public, anon, authenticated;
grant execute on function public.save_push_subscription(text, text, text, text), public.delete_push_subscription(text) to authenticated;
grant execute on function public.push_gone(text, text[]) to anon, authenticated;
grant execute on function public.queue_review_reminders() to service_role;
