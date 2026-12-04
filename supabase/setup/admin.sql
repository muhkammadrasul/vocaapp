-- Bir marta: o'z hisobingizni admin qiladi. EMAIL o'rniga hisobingiz emailini yozing.
-- Admin huquqi faqat 2 bosqichli tekshiruv yoqilgan va kod bilan kirilganda ishlaydi.
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'EMAIL'
on conflict (user_id, role) do update set status = 'active';
select count(*) as adminlar from public.user_roles where role = 'admin' and status = 'active';
