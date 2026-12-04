-- Bir marta ishga tushiriladi (SQL Editor). Har kuni 03:00 UTC da 30 kundan eski o'chirilganlarni
-- BUTUNLAY o'chiradi: kartalar, to'plamlar va o'chirishni so'ragan hisoblar. Qaytarib bo'lmaydi.
-- To'xtatish: select cron.unschedule('vocaapp-purge');
create extension if not exists pg_cron;
select cron.schedule('vocaapp-purge', '0 3 * * *', 'select public.purge_expired()');
