# Arxitektura taklifi (tasdiqlash kutilmoqda)

## Texnologiya
Next.js (App Router) + React + TypeScript + Tailwind, Supabase (Auth, Postgres, Storage, RLS), Vercel.
Supabase'da VocaApp uchun **alohida loyiha** ochiladi; Yong'oq Hub bazasiga tegilmaydi.

## Dizayn tokenlari (hozirgi koddan, o'zgarmaydi)
| Token | Qiymat | | Token | Qiymat |
|---|---|---|---|---|
| bg | #0a092d | | gold | #ffcd1f |
| s1 | #1b1c4b | | ok / okl | #18ae79 / #2ed39b |
| s2 | #2e3056 | | warn | #ff8a3d |
| s3 | #3b3e72 | | bad | #ff5d5d |
| line | #313468 | | mute | #a8b1d4 |
| brand / brand2 | #4255ff / #7a88ff | | shrift | Outfit |

Tugmalar to'liq yumaloq (18px, 600), kartalar 24–34px radius, telefon ustuni eni 560px.
Ranglar CSS o'zgaruvchilariga o'tkaziladi (keyin yorug' mavzu uchun), ko'rinish o'zgarmaydi.

## Yo'llar
| Hozir (hash) | Yangi | Izoh |
|---|---|---|
| #home | `/` | |
| #edit, #edit-id | `/create`, `/edit?set=` | Import shu yerda |
| #set-id | `/set?id=` | |
| #flash, #learn, #test, #match | `/study/flashcards?set=` va h.k. | |
| #library, #search | `/library`, `/search` | |
| #profile, #auth | `/profile`, `/settings`, `/auth/*` | |
| — | `/s/[id]` | ommaviy to'plamni ulashish havolasi (serverda chiziladi) |
| keyin | `/classes`, `/teacher`, `/admin` | |

**Nega `?id=`:** o'qish sahifalari oldindan tayyorlanadigan statik qobiq bo'ladi va internetsiz ham ochiladi.

## Ma'lumot oqimi
Local-first saqlanadi: ekranlar mahalliy bazadan (IndexedDB) o'qiydi, o'zgarishlar navbatga yoziladi, internet bo'lganda
Supabase'ga yuboriladi. Huquqlar RLS bilan, reytingga ta'sir qiladigan natijalar serverda tekshiriladi.

## Asosiy jadvallar (batafsil sxema keyingi bosqichda)
profiles, user_roles, study_sets, flashcards, study_set_versions, version_cards, folders, folder_items,
study_set_shares, user_card_progress, study_sessions, study_mode_attempts, user_favorites.
Hamma asosiy kalitlar UUID; to'plam va kartalar avval "yumshoq" o'chiriladi.

## Xavflar
- Next.js'ga ko'chirishda ko'rinish yoki internetsiz ishlash buzilishi mumkin. Chora: har ekranni oldin/keyin skrinshot bilan solishtirish.
- Brauzer ovozi qurilmaga qarab farq qiladi.
- Supabase bepul tarifida email xatlari soni cheklangan.
