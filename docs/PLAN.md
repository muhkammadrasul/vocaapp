# Reja: birinchi versiya (o'quvchi qismi)

Har bosqich oxirida: tip tekshiruvi, lint, build, testlar, hisobot va tasdiq.

- [x] **1. Audit va arxitektura** (shu hujjatlar) — tasdiqlangan
- [x] **2. Next.js'ga ko'chirish**, yangi funksiyasiz — bajarildi, tasdiq kutilmoqda
  - 10 ekran eski dastur bilan piksel bo'yicha solishtirildi: farq 0.005% dan kam (Profile bundan mustasno: o'zgaruvchi nomlari uzunroq).
  - 22 ta yo'l headless Edge'da sinaldi, shu jumladan server o'chirilgan holatda.
  - tip tekshiruvi, 7 ta unit test, build: o'tdi. lint: 0 xato, 68 ogohlantirish (eski koddan; ekranlar qayta ishlanganda tozalanadi).
  - `npm audit`: 0 (avval 2 ta edi). Yo'qolgan narsa: bitta HTML fayl yig'ish (`build:single`).
  - Sinalmagan: Supabase sinxroni (loyiha yo'q), haqiqiy telefonda o'rnatish, ovozning eshitilishi, barmoq bilan surish.
- [ ] **3. Supabase sxemasi, RLS, migratsiyalar.** Qabul: begona shaxsiy to'plam o'qilmasligi testda isbotlanadi
- [ ] **4. Hisoblar va profil** (email tasdiqlash, Google, parol tiklash, sozlamalar)
- [ ] **5. To'plamlar, papkalar, Library, ulashish, "Qiyin so'zlar" to'plami**
- [ ] **6. Flashcards va Learn** (3 marta qoidasi + kunlik takrorlash)
- [ ] **7. Test va Match**
- [ ] **8. Offline (IndexedDB) va sinxronlash**
- [ ] **9. Rus tili, VocaApp logotipi, yakuniy tekshiruv, joylash**

Keyingi versiyalar: o'yinlar (yangi nom va ko'rinish), sinflar va topshiriqlar, reyting, xabarlar,
ommaviy qidiruv, admin panel, yorug' mavzu.
