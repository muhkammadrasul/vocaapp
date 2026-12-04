-- Admin to'plamni ommaviylikdan olib tashlasa, egasi (yoki uning qurilmasi sinxronlaganda) qayta ommaviy
-- qila olmasin. Qayta ishga tushirsa bo'ladi.
alter table public.study_sets add column if not exists blocked_at timestamptz;

create or replace function public.guard_blocked_set()
returns trigger language plpgsql security definer set search_path = '' as $$
declare was timestamptz := case when tg_op = 'UPDATE' then old.blocked_at end;
begin
  if new.blocked_at is distinct from was then
    -- foydalanuvchi so'rovida faqat admin o'zgartiradi
    if auth.uid() is not null and not public.is_admin() then
      raise exception 'only an administrator can block a set' using errcode = '42501';
    end if;
    insert into public.audit_logs (actor_id, action, target_type, target_id)
    values (auth.uid(), case when new.blocked_at is null then 'set.unblock' else 'set.block' end, 'study_set', new.id::text);
  end if;
  -- xato qaytarmaymiz: aks holda egasining sinxronlashi to'xtab qoladi
  if new.blocked_at is not null then new.visibility := 'private'; end if;
  return new;
end $$;
revoke execute on function public.guard_blocked_set() from public, anon, authenticated;

drop trigger if exists study_sets_blocked on public.study_sets;
create trigger study_sets_blocked before insert or update on public.study_sets for each row execute function public.guard_blocked_set();
