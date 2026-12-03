# 1-bosqich: mavjud dastur auditi (2026-12-03)

Manba: `StudyCards` (Vite 5, React 18, TypeScript, Tailwind 3), taxminan 4100 qator.
Asl nusxa `OneDrive\Desktop\PROJECTS\Voca App\studycards` da o'zgarishsiz turibdi.

**Tekshirilgan:** `npm ci` va `npm run build` xatosiz. Bosh sahifa, to'plam va Flashcards brauzerda ko'rildi.
**Tekshirilmagan:** Learn, Test va o'yinlar brauzerda sinalmagan; bulut sinxronlash jonli Supabase'da hech qachon ishga tushirilmagan.
`npm audit`: 2 ta ogohlantirish (1 high). Avtomatik testlar va lint sozlamasi yo'q.

## Kodni o'qib topilgan xatolar (ishga tushirib tasdiqlanmagan)

| # | Muammo | Qayerda | Oqibati |
|---|---|---|---|
| 1 | Namuna to'plamlar id'si UUID emas (`seed-set-5`, `seed-1`), ro'yxatdan o'tganda ular bulutga yuboriladi | `lib/seed.ts`, `lib/cloud.ts` (`onSession`) | Baza rad etadi, sinxron navbati tiqiladi |
| 2 | Faqat qurilmada bor to'plamlar "yangi" deb qayta yuboriladi | `lib/cloud.ts` (`pull`) | Bir qurilmada o'chirilgan to'plam boshqasidan qayta tiklanadi |
| 3 | Sinxron 5 urinishdan keyin amalni jimgina tashlab yuboradi | `lib/cloud.ts` (`flush`) | Ma'lumot yo'qoladi, foydalanuvchi bilmaydi |
| 4 | Saqlash joyi to'lsa xato yutiladi | `lib/store.ts` (`writeNow`) | Rasmli to'plamlar saqlanmay qolishi mumkin |
| 5 | Match natijasini brauzer o'zi yuboradi, hamma natijani hamma o'qiydi | `supabase/schema.sql` | Reytingni aldash mumkin |
| 6 | Parol kamida 6 belgi | `pages/Profile.tsx` | PDF: 8 belgi va 1 raqam |

## PDF bilan farq (birinchi versiya doirasida)

| Bo'lim | Hozir bor | Yetishmaydi |
|---|---|---|
| Brend | "StudyCards" | VocaApp nomi, logotip |
| Menyu | Home, Create, Library, Import | 4-o'rinda Profile (Import → Create ichiga) |
| Til | o'zbek, ingliz | rus; asosiy til ingliz |
| Mavzu | faqat qorong'i | Light/System (keyinroq, tasdiqlangan) |
| Hisob | email, Google (sinalmagan) | email tasdiqlash, parol tiklash, username, rasm, sessiyalar |
| To'plam | nom, tavsif, rasm, papka, ommaviy/shaxsiy, matnli import | muqova, tarjima tili, daraja, kategoriya, teglar, misol gap, CSV/Excel, ulashish huquqlari, versiyalar, 30 kunlik o'chirish |
| Library | to'plamlar, papkalar, saqlanganlar, qidiruv | Recent, Favorites, Shared, Downloaded, saralash |
| Flashcards | aylantirish, surish, yulduz, ovoz, aralashtirish, orqaga | tezlik (0.5–1.5x), "bilmayman"larni oxirida avtomatik takrorlash, umumiy old/orqa sozlamasi, misol gap |
| Learn | Leitner, tanlash/yozish | ikki yo'nalish, 70/30, 3 marta ketma-ket qoidasi, maslahatlar |
| Test | tanlash, to'g'ri/noto'g'ri, yozma, moslash | bo'sh joy to'ldirish, ixtiyoriy savol soni, vaqt, ikki yo'nalish, ball (1/2/3), faqat xatolarni qayta |
| Match | 6 juft, taymer, reyting | moslashuvchan juft soni, vaqt chegarasi, xato urinishlar soni, ovoz |
| Offline | service worker, `localStorage` | IndexedDB, yuklab olish, konflikt tanlash, "Retry Sync" |
