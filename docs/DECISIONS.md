# Qarorlar daftari

Spetsifikatsiya: `docs/SPEC.txt` (PDF matni). Asl PDF skrinshotlarida shaxsiy ma'lumot bor, repozitoriyga qo'shilmaydi.

## Foydalanuvchi tasdiqlagan (2026-12-03)
1. Hozirgi dizayn va interfeys saqlanadi.
2. Next.js'ga ko'chiriladi.
3. Ish papkasi `C:\dev\vocaapp`.
4. Birinchi versiya: o'quvchi qismi.
5. Qorong'i mavzu asosiy, yorug' mavzu keyin.
6. O'yinlar: foydalanuvchi qoidalari, VocaApp'ning o'z nomi va grafikasi.
7. Hozircha brauzer ovozi; saqlanadigan audio keyin.
8. Learn: 3 marta ketma-ket to'g'ri + keyin kunlar bo'yicha takrorlash.
9. Qo'shimcha: "Qiyin so'zlar" avtomatik to'plami.

10. Ko'chirish davridan Blast va Blocks yashirilgan (yangi o'yinlar tayyor bo'lguncha).
11. Test javobi faqat oxirida ko'rsatiladi (PDF matni), "Instant feedback" tugmasi qo'shilmaydi.
12. Matnli import Create ichida, 4-menyu Profile.

## Foydalanuvchi tasdiqlagan (2026-12-04)
13. PDF'dagi hamma narsa bosqichma-bosqich qo'shiladi; avval o'rganish rejimlari.
14. Learn: 10 talik davralar, natija saqlanadi.
15. Test bali savol turiga qarab: tanlash va to'g'ri/noto'g'ri 1, moslash 2, yozish va bo'sh joy 3.
16. Har bir qism tayyor va tekshirilgach commit qilinadi (internetga yuborilmaydi).

## PDF'da yozilmagan, o'zim tanlaganim (o'zgartirish mumkin)
- Bo'sh joy savoli: misol gapda so'z yashiriladi; misol gap bo'lmasa tarjima va "w _ _ _ _ w".
- Moslash juftlari tanlangan savol soniga kiradi.
- Match: ekran balandligiga qarab 4, 6 yoki 9 juft; vaqt chegarasi har juftga 15 soniya.
- Shaxsiy rekord bir xil juft soni ichida solishtiriladi.
- Learn'da savol yo'nalishi tasodifiy; takrorlash kuni kelgan so'z davra boshida bir marta so'raladi.
- Talaffuz tugmasi faqat inglizcha to'plamlarda (PDF: audio faqat ingliz tilida).

## Foydalanuvchi tasdiqlagan (2026-12-04, to'plamlar va Library)
17. Qiyin so'z: 2+ marta xato qilingan va o'zlashtirilmagan.
18. Yangi maydonlar to'plam muharririda yig'iladigan "To'plam sozlamalari" bo'limida.
19. Library bo'limlari surilib turadigan tugmalar qatorida.
20. Avtomatik papkalar daraja va kategoriya bo'yicha.

O'zim tanlaganlarim:
- Saqlanmagan o'zgarishlar avtomatik eslab qolinadi va keyingi kirishda tiklanadi (chiqishda savol berilmaydi).
- "Arxiv" va "O'chirilganlar" Library'da "Mening to'plamlarim" pastida.
- "Sevimlilar" bo'limida sevimli to'plamlar va yulduzchali so'zlar.
- Excel'dan birinchi varaqning A, B, C ustunlari olinadi (so'z, tarjima, misol); tashqi kutubxonasiz.
- "So'z tubdan o'zgardi" — matnning taxminan yarmidan ko'pi almashganda so'raladi.

## Foydalanuvchi tasdiqlagan (2026-12-04, baza)
21. Ommaviy to'plam muallifi sifatida faqat foydalanuvchi nomi ko'rinadi.
22. Ommaviy to'plam darrov ko'rinadi; shikoyatlarni admin ko'rib chiqadi.
23. Hisob o'chirilsa 30 kun ichida qaytarish mumkin, keyin shaxsiy ma'lumot o'chadi (PDF taklifi tasdiqlandi).
24. Supabase loyihasi keyinroq, 4-bosqich oldidan ochiladi.

O'zim tanlaganlarim (baza): foydalanuvchi nomi 3–30 ta kichik lotin harfi, raqam yoki "_"; admin va o'qituvchi
huquqlari faqat 2 bosqichli tekshiruv bilan ishlaydi; admin rolini faqat SQL orqali berish mumkin.

4-bosqich (2026-12-04): mehmon rejimi qoladi va ma'lumoti hisobga o'tadi; Google kirish email ishlagandan keyin;
avval asoslar (2 bosqichli tekshiruv, seanslar, hisobni o'chirish keyin); to'plam, papka va natijalar hozir
sinxronlanadi (ziddiyat tanlash oynasi va to'liq offline keyin).

## Foydalanuvchi tasdiqlagan (2026-12-04, joylash)
25. Birinchi bosqichda faqat o'zi ishlatadi.
26. Yopiq GitHub ombori + Vercel.
27. Joylashdan oldin nom VocaApp va PDF g'oyasi bo'yicha logotip.
28. Saytga o'zgarish faqat ruxsat bilan chiqadi.
29. Ilova belgisi oq fonda (B variant).

## Foydalanuvchi tasdiqlagan (2026-12-04, keyingi qismlar)
33. PDF'dagi hamma narsa birin-ketin: hisob, ulashish, internetsiz rejim, admin, sinflar, reyting va xabarlar, o'yinlar, rus tili.
34. Shaxsiy to'plam foydalanuvchi nomi bo'yicha ulashiladi; havola faqat ommaviy to'plamlar uchun.
35. Admin faqat foydalanuvchining o'zi (2 bosqichli tekshiruv bilan).
36. O'yinlarning yetishmayotgan qoidalarini Claude taklif qiladi, foydalanuvchi tasdiqlaydi.
37. Rus tili uchun kirill matnga o'xshash qo'shimcha shrift; inglizcha va o'zbekcha ko'rinish o'zgarmaydi.

## Ishlash tartibi
Hozirgi ekranlar qayta bezatilmaydi. Har bosqichdan oldin reja, noaniq narsalar bo'yicha tanlab yuboriladigan savollar
(takliflar bilan), oxirida hisobot va tasdiq.

## Ochiq (keyingi bosqichlarda so'raladi)
Performance reytingi formulasi; Blocks va Charms batafsil qoidalari; offline hajm chegarasi;
xabarni o'chirish tartibi; audio xizmati va xarajati.
Rus tili uchun shrift: Outfit'da kirill harflari yo'q (9-bosqichdan oldin hal qilinadi).

## Moslashuvchan joylashuv (2026-12-04, foydalanuvchi tanlovi)
Planshet va kompyuterda menyu chap tomonda (768px dan belgilar, 1100px dan nomlari bilan), ro'yxatlar 2–3 ustunda,
o'rganish ekranlari o'rtada. Telefon ko'rinishi o'zgarmagan. Dizayn va ranglar saqlangan.
30. (28-qaror o'rniga) Tekshiruvdan o'tgan o'zgarishlar saytga so'ramasdan chiqariladi.
31. (25-qaror o'rniga) Dastur boshqa odamlarga ham ulashiladi; har bir o'zgarishda ularning ma'lumoti va maxfiyligi hisobga olinadi.
32. PDF'ning qolgani qism-qism, to'xtamasdan qilinadi (faqat foydalanuvchi qarori kerak joyda so'raladi). Tartib: hisob va kamchiliklar birinchi.
38. 2 bosqichli tekshiruv: autentifikator ilovasi (TOTP). Ilova yoqolsa, tiklash: SQL orqali auth.mfa_factors dan omilni o'chirish (zaxira kodlar yo'q).
39. Profil sozlamalarida "umumiy reytingda qatnashish" tugmasi ko'rsatilmaydi (reyting hali yo'q); qiymati o'chiq saqlanadi.
40. Mehmon ilovaga kirganda ro'yxatdan o'tish sahifasi ko'rsatiladi (seansda bir marta), "Hisobsiz davom etish" qoladi.
41. (40-qaror o'rniga) Hisobga kirish majburiy: kirmaguncha faqat kirish, parol tiklash va maxfiylik sahifalari ochiladi.
42. Email bilan ro'yxatdan o'tish yashirilgan (begonalarga tasdiqlash xati bormaydi); yangi odamlar Google orqali kiradi, emailli eski hisoblar "Kirish"dan.
45. 43 va 44-qarorlar bekor qilindi: Profildagi "Sozlamalar" qatori, zaxira eksporti, "barcha qurilmalardan chiqish" va parol qatori qaytarildi.
46. "Zaxira eksporti" va "barcha qurilmalardan chiqish" tugmalari yana olib tashlandi. Tanlangan rang profil rasmining hoshiyasi: bosh sahifa, Profil va Sozlamalarda.
47. Muharrir: faqat Term va Definition ko'rinadi (qolgani "⋮" ichida), sozlamalar alohida oynada, bepul skanerlash (tesseract.js, foydalanuvchi ruxsati bilan o'rnatildi). Profil: sozlamalar, faollik, haftalik seriya.
48. Qoralamalar bo'limi: tugallanmagan ish avtomatik saqlanadi; "Yaratish" bo'sh sahifadan boshlaydi, eski ish Qoralamalarda qoladi. Qoralamalar shu qurilmada saqlanadi.
49. "Parolni o'zgartirish" faqat parol bilan kirilganda ko'rinadi (Google bilan kirilganda yashirin).
50. Foydalanuvchi qarori (2026-12-05): 2 bosqichli tekshiruv hech kimda, adminda ham, yo'q. Bu PDF talabidan chekinish; oqibati aytilgan (admin hisobi faqat parol/Google bilan himoyalanadi). Skript: 20261204000600_no_mfa.sql.
51. Hisob sozlamalaridagi "Rasmni almashtirish" hududi olib tashlandi: profil rasmi Google akkauntidan olinadi.
52. Rus tili qo'shildi (kirill uchun Jost shrifti). Admin panelda "Tashriflar": har hisob bitta tashrif buyuruvchi, tashriflar sana-vaqti bilan.
53. Ommaviy to'plam muallifining profil rasmi hammaga ko'rinadi (21-qarorga qo'shimcha). Skript: 20261204000800_creator_photo.sql.
54. Ro'yxatdan o'tmagan tashriflar ham yoziladi (tasodifiy qurilma kodi, turi, til, vaqt; IP va ism yo'q). Skript: 20261204000900_guest_visits.sql.
55. Android ilovasi: PWABuilder (TWA), paket com.vocaapp.app, saytdan /vocaapp.apk orqali yuklab olinadi; sayt yangilansa ilovada ham yangilanadi. Imzo kaliti repoda saqlanmaydi.
56. Sinxronlash serverdan barcha qatorlarni 1000 talab sahifalab oladi. Qurilma xotirasiga yozib bo'lmasa, tepada ogohlantirish chiqadi.
57. Sozlamalar pastida "Taklif yoki shikoyat": xabar faqat adminga boradi (Admin panel, Shikoyatlar), soatiga 5 tagacha; hisob o'chsa xabarlar ham o'chadi. Skript: 20261205001000_feedback.sql.
58. Foydalanuvchi qarori: kirish sahifasida "Mehmon sifatida kirish" bor (majburiy kirish bekor qilindi). Mehmon ma'lumoti qurilmada; keyin hisobga kirsa, hisobiga o'tadi.
59. Kirish sahifasidagi APK havolasi olib tashlandi (Sozlamalarda qoladi), o'rnida ro'yxatdan o'tish afzalliklari. Mehmon uchun Profil sahifasida "Kirish" tugmasi.
60. Admin panel, Tashriflar: ro'yxatdan o'tmaganlar orasida mehmon rejimidan foydalanganlar belgilanadi va yuqorida turadi. Skript: 20261205001100_guest_mode.sql.
61. Admin panel: "Mehmon bo'lganlar" ro'yxatida faqat mehmon rejimiga kirganlar; qolgan hisobsiz qurilmalar "Faqat ochib ko'rganlar" tugmasi ostida.
62. Foydalanuvchi qarori: mehmon bo'lgan qurilmadan keyin hisobga kirilsa, tashriflar hisobga biriktiriladi va adminga ko'rinadi. Maxfiylik matnida yozilgan; hisob o'chsa ular ham o'chadi. Skript: 20261205001200_guest_link.sql.
63. Planshet va kompyuter: yuqori panel (menyu, qidiruv, "+", hisob) va chapdan ochiladigan menyu; telefonda pastki menyu qoladi, bandlar Sozlamalarda. Blast PDF qoidalari bo'yicha qaytarildi (Blocks yashirin). Guruhlar, sinflar va bildirishnomalar keyingi bosqichda: guruhni har kim, sinfni faqat tasdiqlangan o'qituvchi ochadi. Qadalgan jildlar hozircha shu qurilmada.
64. Ovoz endi Kartochkalar va Test natijasida ham chalinadi, balandroq; Sozlamalarda sinab ko'rish tugmasi. Titrash faqat Android'da (iPhone va kompyuterda qurilma qo'llamaydi).
65. Foydalanuvchi qarori: yangi menyu bandlari faqat planshet va kompyuterda. Telefonda Sozlamalardagi menyu yo'q; faqat Qoralamalar Profil sahifasida (63-qarorning telefon qismi bekor).
66. Guruhlar (har kim ochadi) va sinflar (faqat tasdiqlangan o'qituvchi/admin): kod yoki havola bilan qo'shilish, o'z to'plamini qo'shish (sinfda faqat o'qituvchi), a'zolar faqat ko'radi va o'rganadi. Bildirishnomalar: ulashish, yangi a'zo, yangi to'plam, admin e'loni, takrorlash vaqti. Topshiriqlar, o'qituvchi paneli, reyting va xabar yozish bu bosqichda yo'q. Skript: 20261205001300_groups.sql.
67. Sozlamalarga "Internetsiz saqlash" (ulashilgan/guruh to'plamlari o'rganilganda qurilmaga saqlanadi, standart yoqiq) va mavzu (tizim/yorug'/qorong'i, standart qorong'i) qo'shildi.
68. Foydalanuvchi qarori: "Android ilovasini yuklab olish" tugmasi dasturdan olib tashlandi (fayl va assetlinks saytda qoladi). Ovoz endi <audio> orqali (iPhone ovozsiz rejimida ham), titrash kuchliroq.
69. Push bildirishnomalar: bazadagi trigger (pg_net) → Vercel /api/push (web-push, VAPID) → qurilma. Kalitlar Vercel'da (VAPID_PRIVATE_KEY, PUSH_SECRET) va private.push_config da, repoda yo'q. Kunlik takrorlash eslatmasi pg_cron bilan 14:00 UTC. Skript: 20261206001400_push.sql.
70. Telefonda Profil sahifasida "Faollik" ostida "Bildirishnomalar" tugmasi (o'qilmaganlar soni bilan).
71. Tuzatish: Supabase so'rovida .catch yo'q (push o'chirish xato berardi) va await qilinmasa so'rov yuborilmaydi; ovoz: birinchi bosishdagi "tayyorlash" haqiqiy ovozni to'xtatib qo'yardi, endi to'xtatmaydi va <audio> ishlamasa Web Audio'ga o'tadi. Sozlamalarda ovoz/titrash holati hisoboti.
72. Foydalanuvchi qarori (2026-12-08): mehmon rejimi 1 daqiqa; keyin ro'yxatdan o'tmaguncha ilova yopiladi. Vaqt vocaapp-guest-since kalitida (chiqish yoki yangilash qaytarmaydi; brauzer ma'lumoti tozalansa qayta boshlanadi).
73. Kirish sahifasi Quizlet uslubida: logotip shaklidagi rasm (o'zimiz chizgan qiz), faqat "Google bilan davom etish" (+ mehmon tugmasi). "Hisobingiz bormi? Kirish" va 1 daqiqa haqidagi yozuv olib tashlandi (foydalanuvchi qarori). Pastki menyudan backdrop-blur olib tashlandi (Android emulyatorida chiziqlar).
74. Kirish sahifasidagi chizma o'rniga foto: public/welcome.jpg (Christina @ wocintechchat.com, Unsplash litsenziyasi). Quizlet fotosi ishlatilmadi (mualliflik huquqi). Offline uchun precache'da.
75. Foydalanuvchi so'rovi: muallif hamma ommaviy to'plamlarini bitta havola bilan ulasha oladi (`/search?set=<muallif>`, yangi jadval yoki skript kerak emas; yopiq to'plamlar ko'rinmaydi). "Ulashish" menyusi egasi uchun bitta oynaga birlashtirildi: to'plam havolasi, hamma to'plamlarim havolasi va odam nomi bilan ulashish. Kutubxonaning "My sets" bo'limida ham tugma bor.
76. Foydalanuvchi so'rovi: "Beginner 11: Common verbs 2" — Common verbs'ning 2-qismi (50 ta yangi fe'l, boshqa Beginner to'plamlar bilan takrorsiz). Skript: supabase/setup/beginner-verbs-2.sql (email kerak emas; egasi, papkasi va ko'rinishi 1-qismdan olinadi). Flutter ilova ham shu bazadan o'qigani uchun to'plam u yerda ham chiqadi.
