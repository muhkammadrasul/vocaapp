-- Rasm va audio omborlari. set-media yopiq: faqat to'plamni ko'ra oladigan odam o'qiydi.
-- Yo'l tuzilishi: {egasi_id}/{toplam_id}/{fayl}

create or replace function public.try_uuid(p text)
returns uuid language plpgsql immutable set search_path = '' as $$
begin
  return p::uuid;
exception when others then
  return null;
end $$;
revoke execute on function public.try_uuid(text) from public;
grant execute on function public.try_uuid(text) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('set-media', 'set-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'audio/mpeg', 'audio/ogg'])
on conflict (id) do nothing;

create policy set_media_read on storage.objects for select
  using (bucket_id = 'set-media' and public.can_view_set(public.try_uuid((storage.foldername(name))[2])));
create policy set_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'set-media' and (storage.foldername(name))[1] = auth.uid()::text and public.can_edit_set(public.try_uuid((storage.foldername(name))[2])));
create policy set_media_update on storage.objects for update to authenticated
  using (bucket_id = 'set-media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'set-media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy set_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'set-media' and (storage.foldername(name))[1] = auth.uid()::text);

create policy avatars_read on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
