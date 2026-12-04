-- Jonli bazada ruxsat qoidalarini sinash. SQL Editor'da butun faylni ishga tushiring.
-- Ikkita vaqtinchalik foydalanuvchi yaratadi va oxirida ATAYLAB xato chiqaradi: shunda hamma narsa
-- bekor qilinadi, bazada hech narsa qolmaydi. Natija xato matnida: "NATIJA: ...".
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  s uuid := gen_random_uuid();
  card uuid := gen_random_uuid();
  folder uuid := gen_random_uuid();
  body jsonb;
  t text;
  q text;
  n bigint;
  who text;
  total int := 0;
  bad text := '';
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, 'rls-a-' || a || '@example.test', '{}'), (b, 'rls-b-' || b || '@example.test', '{}');
  body := jsonb_build_object('id', s, 'title', 'RLS sinov', 'visibility', 'private',
    'cards', jsonb_build_array(jsonb_build_object('id', card, 'term', 'a', 'definition', 'b')));

  -- A: o'z ma'lumotini yaratadi
  perform set_config('request.jwt.claims', jsonb_build_object('sub', a, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  perform public.save_study_set(body);
  insert into public.folders (id, user_id, name) values (folder, a, 'papka');
  insert into public.user_card_progress (user_id, card_id, box) values (a, card, 1);
  -- nazorat: egasi ko'radi (aks holda "ko'rinmadi" natijalari hech narsani isbotlamaydi)
  foreach q in array array[
    format('select count(*) from public.study_sets where id = %L', s),
    format('select count(*) from public.flashcards where set_id = %L', s),
    format('select count(*) from public.folders where id = %L', folder),
    format('select count(*) from public.user_card_progress where card_id = %L', card),
    format('select count(*) from public.profiles where id = %L', a)
  ] loop
    execute q into n;
    total := total + 1;
    if n <> 1 then bad := bad || ' [egasi ko''rmadi: ' || q || ']'; end if;
  end loop;

  -- B va mehmon: A ning hech narsasini ko'rmaydi
  foreach who in array array['boshqa foydalanuvchi', 'mehmon'] loop
    reset role;
    if who = 'mehmon' then
      perform set_config('request.jwt.claims', '', true);
      set local role anon;
    else
      perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
      set local role authenticated;
    end if;
    foreach t in array array[
      format('study_sets where id = %L', s),
      format('flashcards where set_id = %L', s),
      format('study_set_versions where set_id = %L', s),
      format('version_cards where card_id = %L', card),
      format('folders where id = %L', folder),
      format('user_card_progress where card_id = %L', card),
      format('profiles where id = %L', a),
      format('user_roles where user_id = %L', a)
    ] loop
      total := total + 1;
      begin
        execute 'select count(*) from public.' || t into n;
        if n <> 0 then bad := bad || ' [' || who || ' ko''rdi: ' || t || ']'; end if;
      exception when insufficient_privilege then null;
      end;
    end loop;

    -- o'zgartirish urinishlari: xato bo'lishi yoki 0 qator o'zgarishi kerak
    foreach q in array array[
      format('update public.study_sets set title = ''x'' where id = %L', s),
      format('delete from public.study_sets where id = %L', s),
      format('update public.flashcards set term = ''x'' where id = %L', card),
      format('delete from public.folders where id = %L', folder),
      format('update public.profiles set bio = ''x'' where id = %L', a),
      format('insert into public.folders (user_id, name) values (%L, ''x'')', a),
      format('insert into public.user_roles (user_id, role) values (%L, ''admin'')', b),
      format('select public.save_study_set(%L::jsonb)', body),
      format('select public.copy_set(%L)', s),
      format('select public.submit_attempt(gen_random_uuid(), %L, ''test'', 1, 1, 1, 0, 5000)', s)
    ] loop
      total := total + 1;
      begin
        execute q;
        get diagnostics n = row_count;
        if n <> 0 then bad := bad || ' [' || who || ' bajardi: ' || left(q, 60) || ']'; end if;
      exception when others then null;
      end;
    end loop;
  end loop;

  -- ommaviy qilinsa: B o'qiy oladi, lekin o'zgartira olmaydi
  reset role;
  update public.study_sets set visibility = 'public', status = 'published' where id = s;
  perform set_config('request.jwt.claims', jsonb_build_object('sub', b, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  total := total + 2;
  select count(*) into n from public.study_sets where id = s;
  if n <> 1 then bad := bad || ' [ommaviy to''plam ko''rinmadi]'; end if;
  begin
    update public.study_sets set title = 'x' where id = s;
    get diagnostics n = row_count;
    if n <> 0 then bad := bad || ' [begona ommaviy to''plamni o''zgartirdi]'; end if;
  exception when insufficient_privilege then null;
  end;

  reset role;
  raise exception 'NATIJA: % ta tekshiruv. %', total,
    case when bad = '' then 'HAMMASI TO''G''RI' else 'MUAMMO:' || bad end;
end $$;
