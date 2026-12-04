# Baza (Supabase / PostgreSQL)

Migratsiyalar `supabase/migrations/` da, nomi tartibida qo'llanadi. Testlar: `npm test` (`tests/db.test.ts` haqiqiy
PostgreSQL'ni kompyuterda ishga tushiradi; internet va Supabase hisobi kerak emas).

**Holat:** sxema kompyuterda sinalgan va 2026-12-04 da `vocaapp` Supabase loyihasiga qo'yilgan (Seul regioni). Dastur yangi sxemaga moslangan
(`src/lib/cloud.ts`, `src/lib/sync.ts`), lekin haqiqiy loyiha bilan hali sinalmagan.

Auth sozlamalari: Site URL `http://localhost:3100`, Redirect URL `http://localhost:3100/**`, parol kamida 8 belgi,
email tasdiqlash yoqilgan; kod orqali tiklash uchun "Reset password" xat shabloniga `{{ .Token }}` qo'shiladi.

## Jadvallar

| Guruh | Jadvallar |
|---|---|
| Foydalanuvchi | `profiles`, `user_roles`, `role_permissions` |
| To'plam | `study_sets`, `flashcards`, `study_set_versions`, `version_cards`, `study_set_shares` |
| Shaxsiy tartib | `folders`, `user_sets` (asosiy papka, sevimli), `folder_shortcuts` |
| O'rganish | `user_card_progress` (yulduzcha ham), `study_attempts` |
| Nazorat | `moderation_reports`, `audit_logs` |
| Fayllar | `avatars` (ochiq), `set-media` (yopiq; yo'l: `egasi/toplam/fayl`) |

## Kim nima qila oladi

| | Mehmon | Foydalanuvchi | Admin (2 bosqichli tekshiruv bilan) |
|---|---|---|---|
| Ommaviy to'plam | o'qiydi | o'qiydi, nusxa oladi (ruxsat bo'lsa) | boshqaradi |
| Shaxsiy to'plam | — | faqat egasi va ruxsat berilganlar | ko'radi |
| Boshqaning profili | faqat nom va rasm (ommaviy muallif) | shu | ko'radi |
| Progress, papkalar | — | faqat o'ziniki | — |
| Natija yozish | — | faqat `submit_attempt()` orqali | — |

Ulashish: qator = ko'rish; alohida `can_study`, `can_copy`, `can_edit` (matn), `can_manage` (ko'rinish, holat,
nusxa ruxsati, ulashish). Tahrir va boshqarish huquqini faqat egasi beradi.

## Server funksiyalari
`save_study_set` (to'plam + kartalar bitta amalda, versiya yaratadi), `copy_set`, `transfer_set`, `submit_attempt`,
`apply_teacher`, `request_account_deletion` / `cancel_account_deletion`, `admin_set_suspended`, `purge_expired`.

`submit_attempt`: bir xil id ikki marta yozilmaydi; imkonsiz qiymat rad etiladi; bir daqiqada 30 tadan ko'p
qabul qilinmaydi; juda tez natija `suspicious` deb belgilanadi (chegaralar taxminiy: Match'da juftiga 0.6 s,
Test'da to'g'ri javobiga 0.7 s).

## Supabase'ga qo'yish (4-bosqich oldidan)
1. supabase.com'da yangi `vocaapp` loyihasi (Yong'oq Hub loyihasi emas).
2. SQL Editor'da uchta migratsiyani nomi tartibida ishga tushirish (bajarilgan). "Potential issue detected" oynasida **Run query** bosilishi shart, aks holda fayl bajarilmaydi.
3. Birinchi admin (avval ro'yxatdan o'tib, 2 bosqichli tekshiruvni yoqqach):
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'SIZNING_EMAILINGIZ';
   ```
4. Kunlik tozalash (Database → Cron): `select public.purge_expired();`

Supabase tekshiruvchisi `public.creators` ko'rinishini "security definer view" deb ogohlantiradi — bu ataylab:
u faqat ommaviy mualliflarning nomi va rasmini beradi.

## Hali yo'q
Sinflar va topshiriqlar, xabarlar, bildirishnomalar, reyting jadvallari, kirishlar tarixi — o'z bosqichlarida.

## Jonli bazada ruxsat sinovi (2026-12-04)
`supabase/checks/rls.sql` haqiqiy loyihada ishga tushirildi: 43 ta tekshiruv, hammasi to'g'ri (egasi ko'radi; boshqa
foydalanuvchi va mehmon shaxsiy ma'lumotni ko'rmaydi va o'zgartirmaydi). Sinalmagan: fayl ombori, aniq odamga
ulashish, admin huquqlari. Ruxsat qoidasi o'zgarsa, skript qayta ishga tushiriladi.

## Hisobni o'chirish
Dasturda so'rov va bekor qilish bor. 30 kundan keyin butunlay o'chirish uchun `supabase/setup/cron.sql` bir marta
ishga tushirilishi kerak (hali tushirilmagan). Qayta tasdiqlash dasturda tekshiriladi, serverda emas.

## Rasmlar (2026-12-04)
Karta rasmlari va muqovalar `set-media` omborida (`egasi/toplam/mazmun-izi.jpg`) sinxronlanadi. Haqiqiy ombor bilan
hali sinalmagan, saytga chiqarilmagan. Ma'lum kamchiliklar: olib tashlangan rasm fayli omborda qoladi; hisob butunlay
o'chirilganda (`purge_expired`) ombor fayllari va avatar o'chmaydi; eski versiyadagi qurilma tahrirlasa, rasm yo'li
tozalanishi mumkin.

## Admin va 2FA (2026-12-04)
Haqiqiy loyihada `20261204000300_mfa.sql` va `..000400_moderation.sql` qo'yilgan, egasining hisobiga admin roli
berilgan, 2 bosqichli tekshiruv yoqilgan; foydalanuvchi admin panel ochilganini tasdiqladi. Panel amallari
(bloklash, to'xtatish, shikoyat) haqiqiy bazada hali sinalmagan.
Ma'lum kamchilik: sessiya tugaganda Profil "Xatolik yuz berdi" deydi, "qayta kiring" tugmasi yo'q.

## Ulashish (2026-12-04)
`20261204000500_sharing.sql` haqiqiy loyihaga qo'yilgan. Ikki hisob bilan hali sinalmagan. Tahrirlash ruxsatini berish
dasturda yo'q.
