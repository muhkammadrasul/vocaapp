-- Foydalanuvchi qarori (2026-12-05): hech kimda, adminda ham, 2 bosqichli tekshiruv bo'lmaydi.
-- Ogohlantirilgan oqibat: admin hisobi faqat parol yoki Google bilan himoyalanadi.
-- Qaytarish: 20261204000300_mfa.sql va 000100 dagi has_role() ni qayta ishga tushirish.

-- admin va o'qituvchi huquqi uchun aal2 talab qilinmaydi
create or replace function public.has_role(p_role text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid() and r.role = p_role and r.status = 'active' and p.suspended_at is null
  )
$$;

create or replace function public.mfa_ok()
returns boolean language sql stable set search_path = '' as $$ select true $$;

-- oldin yoqilgan kodlar o'chiriladi, aks holda kirishda yana so'ralardi
delete from auth.mfa_factors;
