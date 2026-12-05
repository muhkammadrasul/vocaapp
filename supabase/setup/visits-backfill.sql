-- Bir marta: tashriflar yozila boshlashidan OLDINGI ma'lumot. To'liq emas: Supabase faqat ro'yxatdan o'tgan
-- vaqtni, oxirgi kirishni va hozir ochiq seanslarning boshlanishini saqlaydi.
insert into public.visits (user_id, visited_at)
select x.user_id, x.at
from (
  select id as user_id, created_at as at from auth.users
  union select id, last_sign_in_at from auth.users where last_sign_in_at is not null
  union select user_id, created_at from auth.sessions
) x
join public.profiles p on p.id = x.user_id
where not exists (select 1 from public.visits v where v.user_id = x.user_id and abs(extract(epoch from v.visited_at - x.at)) < 1800);

select u.email, count(v.id) as tashriflar, max(v.visited_at) as oxirgisi
from public.visits v join auth.users u on u.id = v.user_id group by u.email order by 3 desc;
