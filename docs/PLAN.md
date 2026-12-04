# Reja: birinchi versiya (o'quvchi qismi)

Foydalanuvchi tanloviga ko'ra 6–7-bosqichlar 3–5-bosqichlardan oldin qilindi.

Har bosqich oxirida: tip tekshiruvi, lint, build, testlar, hisobot va tasdiq.

- [x] **1. Audit va arxitektura** (shu hujjatlar) — tasdiqlangan
- [x] **2. Next.js'ga ko'chirish**, yangi funksiyasiz — tasdiqlangan
  - 10 ekran eski dastur bilan piksel bo'yicha solishtirildi: farq 0.005% dan kam (Profile bundan mustasno: o'zgaruvchi nomlari uzunroq).
  - 22 ta yo'l headless Edge'da sinaldi, shu jumladan server o'chirilgan holatda.
  - tip tekshiruvi, 7 ta unit test, build: o'tdi. lint: 0 xato, 68 ogohlantirish (eski koddan; ekranlar qayta ishlanganda tozalanadi).
  - `npm audit`: 0 (avval 2 ta edi). Yo'qolgan narsa: bitta HTML fayl yig'ish (`build:single`).
  - Sinalmagan: Supabase sinxroni (loyiha yo'q), haqiqiy telefonda o'rnatish, ovozning eshitilishi, barmoq bilan surish.
- [x] **3. Supabase sxemasi, RLS, migratsiyalar** — bajarildi (2026-12-04), tasdiq kutilmoqda. Batafsil: `docs/DATABASE.md`
  - Qabul sharti bajarildi: begona va mehmon shaxsiy to'plamni o'qiy ham, o'zgartira ham olmasligi testda isbotlangan.
  - 21 baza testi; 7 ta qoida ataylab buzib ko'rilganda testlar hammasini tutdi.
  - 2026-12-04: uchala migratsiya haqiqiy `vocaapp` Supabase loyihasiga qo‘yildi (15 jadval, 30 qoida, 2 ombor, 8 ombor qoidasi).
  - Sinalmagan: haqiqiy loyihada ruxsatlarning amalda ishlashi (4-bosqichda sinaladi).
- [ ] **4. Hisoblar va profil** (email tasdiqlash, Google, parol tiklash, sozlamalar)
  - 2026-12-04: asosiy qism yozildi: ro'yxatdan o'tish, kirish, parol tiklash, profil, mehmon ma'lumotini ko'chirish,
    to'plam/papka/natija sinxronlash. Haqiqiy loyihada foydalanuvchi sinagan: ro'yxatdan o'tish, email tasdiqlash, kirish,
    xatosiz sinxronlash. Telefonda to'plamlar ko'rindi (boshqa qurilmaga sinxronlash). Sinalmagan: parol tiklash, ommaviy qidiruv.
  - Qolgan: yuqoridagi sinovlar, Google, 2 bosqichli tekshiruv, seanslar, hisobni o'chirish. Rasm va muqovalar hali yuborilmaydi.
- [x] **5. To'plamlar, papkalar, Library, "Qiyin so'zlar"** — tasdiqlangan
  - 20 unit test, 39 brauzer yo'li, build o'tdi; lint 0 xato, 72 ogohlantirish.
  - Sinalmagan: haqiqiy Excel dasturidan saqlangan .xlsx (faqat sinov fayli), haqiqiy telefonda fayl tanlash.
  - Hisoblar bilan birga keyinga qoldi (3–4-bosqich): ulashish va havola, ruxsatlar, "Menga ulashilgan",
    "Yuklab olingan", ommaviy bo'limlar va filtrlar, shikoyat, egalikni o'tkazish, to'plam versiyalari.
    Sinflar bilan birga: "faqat sinf" ko'rinishi.
  - Yangi maydonlar bulutga sinxronlanmaydi (3-bosqich sxemasiga qo'shiladi).
- [x] **6. Flashcards va Learn** (3 marta qoidasi + kunlik takrorlash) — tasdiqlangan
- [x] **7. Test va Match** — tasdiqlangan
  - 14 unit test, 27 ta brauzer yo'li (internetsiz holat bilan), build o'tdi; lint 0 xato, 69 ogohlantirish.
  - Sinalmagan: haqiqiy telefon, barmoq bilan surish, ovozlarning eshitilishi.
  - Keyinga qoldi: o'qituvchi savol qiyinligini o'zgartirishi (sinflar bilan birga); misol gap va Learn
    ko'rsatkichi bulutga sinxronlanmaydi (3-bosqich sxemasiga qo'shiladi); to'xtatilgan Test saqlanmaydi (8-bosqich).
- [ ] **8. Offline (IndexedDB) va sinxronlash**
- [ ] **9. Rus tili, VocaApp logotipi, yakuniy tekshiruv, joylash**
  - Foydalanuvchi tanlovi bilan logotip va joylash oldinga surildi: `docs/DEPLOY.md`.

Keyingi versiyalar: o'yinlar (yangi nom va ko'rinish), sinflar va topshiriqlar, reyting, xabarlar,
ommaviy qidiruv, admin panel, yorug' mavzu.
