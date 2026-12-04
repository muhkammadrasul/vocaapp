-- 10 ta Beginner to'plamni hammaga ko'rinadigan (ommaviy) qiladi. EMAIL o'rniga hisob emaili yoziladi.
-- Bekor qilish: visibility = 'private' qilib qayta ishga tushiring.
update public.study_sets set visibility = 'public'
where owner_id = (select id from auth.users where email = 'EMAIL')
  and title ~ '^Beginner [0-9]+:' and status = 'published';

select title, visibility from public.study_sets
where owner_id = (select id from auth.users where email = 'EMAIL') and title ~ '^Beginner [0-9]+:'
order by (substring(title from '[0-9]+'))::int;
