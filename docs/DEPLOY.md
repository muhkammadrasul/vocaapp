# Internetga joylash rejasi

Holat: 1–5-qadamlar bajarildi (2026-12-04). Sayt: https://vocaapp-swart.vercel.app
Ombor (yopiq): https://github.com/muhkammadrasul/vocaapp (`main`).
6-qadam qisman: telefonda kirildi va to'plamlar ko'rindi (foydalanuvchi tasdiqladi). Bosh ekranga o'rnatish,
internetsiz ochilishi, ovoz va barmoq bilan surish hali tasdiqlanmagan.
Ish `vocaapp-bosqich-1` shoxida davom etadi; `main` ni yuklash = nashr qilish. Tekshiruvdan o'tgan o'zgarish so'ramasdan chiqariladi (29-qarordan keyingi tanlov); Supabase SQL va sozlamalari bunga kirmaydi.
Logotip manbasi: `docs/brand/vocaapp-logo.png` (PDF'dan olingan); ikonkalar `public/` da.

## Tanlangan yo'l (foydalanuvchi, 2026-12-04)
- Birinchi bosqichda faqat o'zim ishlataman.
- Kod: yopiq (private) GitHub ombori; sayt: Vercel.
- Joylashdan oldin nom VocaApp, PDF g'oyasi bo'yicha logotip (avval ko'rsatiladi).
- Saytga chiqarish: tekshiruvdan o'tgan o'zgarish avtomatik (`git push` = nashr qilish).

## Qadamlar

| # | Ish | Kim |
|---|---|---|
| 1 | Nomni VocaApp qilish; logotip chizish (SVG, 192 va 512 PNG, iPhone uchun 180 PNG); tasdiqqa ko'rsatish | Claude, tasdiq: foydalanuvchi |
| 2 | Tekshiruv: tip, lint, testlar, build, brauzer yo'llari | Claude |
| 3 | `muhkammadrasul/vocaapp` yopiq ombori; maxfiy kalit yo'qligini qayta tekshirish; `main` ga birlashtirib yuklash | Claude |
| 4 | Vercel: omborni import qilish, ikkita muhit o'zgaruvchisi, Deploy | foydalanuvchi (Claude yo'naltiradi) |
| 5 | Supabase URL Configuration: Site URL va Redirect URLs ga sayt manzili (localhost qoladi) | foydalanuvchi |
| 6 | Telefonda sinov: kirish, to'plamlar chiqishi, bosh ekranga o'rnatish, internetsiz ochilishi, ovoz, surish | foydalanuvchi, tuzatish: Claude |

Muhit o'zgaruvchilari: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (faqat publishable kalit).

Qabul sharti: telefonda sayt ochiladi, o'sha hisob bilan kiriladi, kompyuterda yaratilgan to'plam ko'rinadi,
internet o'chirilganda ham ochiladi.

## Bilib qo'yish kerak
- Supabase'ning o'z xat xizmati faqat loyiha jamoasi a'zolariga, soatiga 2 ta xat yuboradi
  (https://supabase.com/docs/guides/auth/auth-smtp). Boshqalar ro'yxatdan o'tishi uchun avval alohida SMTP,
  maxfiylik sahifasi va shikoyatlarni ko'rish vositasi kerak.
- Vercel'ning bepul (Hobby) tarifi faqat shaxsiy, notijorat foydalanish uchun
  (https://vercel.com/docs/plans/hobby).
- `localhost` dagi ma'lumot yangi manzilga o'zi o'tmaydi: avval hisobga kirib sinxronlash kerak. Rasm, muqova va
  Test/Match tarixi hozircha o'tmaydi (zaxirani qayta yuklash tugmasi ham yo'q).
- Brauzerdagi saqlash kaliti `studycards-v1` o'zgartirilmaydi, aks holda mavjud ma'lumot ko'rinmay qoladi.
