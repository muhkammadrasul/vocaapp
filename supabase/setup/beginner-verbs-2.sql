-- "Beginner 11: Common verbs 2" — "Beginner 9: Common verbs" ning 2-qismi (yana 50 ta fe'l).
-- SQL Editor'da bir marta ishga tushiriladi; email kerak emas: egasi, papkasi va ko'rinishi
-- (ommaviy/yopiq) 1-qismdan olinadi. Qayta ishga tushirilsa takror qo'shmaydi.
do $do$
declare
  first_set public.study_sets;
  fid uuid;
  sid uuid;
  pair text;
  n int := 0;
  words text := $w$
bring=olib kelmoq;carry=ko'tarib yurmoq;send=yubormoq;find=topmoq;lose=yo'qotmoq;keep=saqlab qolmoq;put=qo'ymoq;leave=ketmoq;stay=qolmoq;live=yashamoq
meet=uchrashmoq;call=qo'ng'iroq qilmoq;tell=aytib bermoq;show=ko'rsatmoq;try=urinib ko'rmoq;use=foydalanmoq;make=yasamoq;build=qurmoq;cut=kesmoq;borrow=qarz olmoq
lend=qarz bermoq;fix=tuzatmoq;pay=to'lamoq;spend=sarflamoq;win=yutmoq;travel=sayohat qilmoq;drive=mashina haydamoq;hide=yashirmoq;visit=tashrif buyurmoq;enjoy=zavqlanmoq
feel=his qilmoq;laugh=kulmoq;cry=yig'lamoq;smile=jilmaymoq;like=yoqtirmoq;hope=umid qilmoq;believe=ishonmoq;choose=tanlamoq;decide=qaror qilmoq;change=o'zgartirmoq
move=ko'chmoq;turn=burilmoq;stop=to'xtamoq;push=itarmoq;pull=tortmoq;throw=otmoq;catch=tutib olmoq;fall=yiqilmoq;return=qaytmoq;arrive=yetib kelmoq
$w$;
begin
  select * into first_set from public.study_sets where title = 'Beginner 9: Common verbs' order by created_at limit 1;
  if first_set.id is null then raise exception '"Beginner 9: Common verbs" to''plami topilmadi'; end if;
  if exists (select 1 from public.study_sets where owner_id = first_set.owner_id and title = 'Beginner 11: Common verbs 2') then
    raise notice 'Allaqachon bor, hech narsa qo''shilmadi';
    return;
  end if;
  select folder_id into fid from public.user_sets where user_id = first_set.owner_id and set_id = first_set.id;

  insert into public.study_sets (owner_id, title, description, term_lang, def_lang, level, category, visibility, status)
  values (first_set.owner_id, 'Beginner 11: Common verbs 2', 'Beginner (A1) vocabulary', 'en-US', 'uz-UZ', 'a1', 'Vocabulary', first_set.visibility, 'published')
  returning id into sid;
  foreach pair in array regexp_split_to_array(btrim(words, E' \n\r'), E'[;\r\n]+') loop
    insert into public.flashcards (set_id, position, term, definition)
    values (sid, n, split_part(pair, '=', 1), split_part(pair, '=', 2));
    n := n + 1;
  end loop;
  insert into public.user_sets (user_id, set_id, folder_id) values (first_set.owner_id, sid, fid);
end $do$;

select s.title, s.visibility, count(c.id) as sozlar
from public.study_sets s join public.flashcards c on c.set_id = s.id
where s.title in ('Beginner 9: Common verbs', 'Beginner 11: Common verbs 2')
group by s.title, s.visibility order by s.title;
