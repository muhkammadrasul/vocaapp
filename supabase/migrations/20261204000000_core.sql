-- VocaApp: asosiy jadvallar. Hamma asosiy kalitlar UUID; ruxsatlar keyingi migratsiyada.

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- foydalanuvchilar ----------
-- Email auth.users da qoladi, bu jadvalda takrorlanmaydi.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  full_name text not null default '' check (char_length(full_name) <= 120),
  bio text not null default '' check (char_length(bio) <= 500),
  avatar_path text,
  cover_path text,
  accent_color text check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  language text not null default 'en' check (language in ('en', 'uz', 'ru')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  profile_visibility text not null default 'private' check (profile_visibility in ('private', 'public')),
  leaderboard_opt_in boolean not null default false,
  suspended_at timestamptz,
  -- hisobni o'chirish so'rovi: 30 kun ichida bekor qilish mumkin
  deletion_requested_at timestamptz,
  delete_public_sets boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('student', 'teacher', 'admin')),
  status text not null default 'active' check (status in ('active', 'pending', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.role_permissions (
  role text not null check (role in ('student', 'teacher', 'admin')),
  permission text not null,
  primary key (role, permission)
);
insert into public.role_permissions (role, permission)
select t.role, p.permission
from (values
  ('student', array['sets.create', 'sets.study']),
  ('teacher', array['sets.create', 'sets.study', 'classes.manage', 'assignments.manage']),
  ('admin', array['sets.create', 'sets.study', 'classes.manage', 'assignments.manage', 'users.manage', 'roles.manage', 'content.moderate', 'platform.settings'])
) as t (role, perms)
cross join lateral unnest(t.perms) as p (permission);

-- ---------- to'plamlar ----------
create table public.study_sets (
  id uuid primary key default gen_random_uuid(),
  -- egasi hisobini o'chirsa va ommaviy to'plam qoldirilsa, null bo'ladi
  owner_id uuid references public.profiles (id) on delete set null,
  title text not null default '' check (char_length(title) <= 200),
  description text not null default '' check (char_length(description) <= 2000),
  cover_path text,
  term_lang text not null default 'en-US' check (char_length(term_lang) <= 10),
  def_lang text not null default 'uz-UZ' check (char_length(def_lang) <= 10),
  level text check (level in ('a1', 'a2', 'b1', 'b2', 'c1', 'c2')),
  category text check (char_length(category) <= 60),
  tags text[] not null default '{}' check (cardinality(tags) <= 10),
  visibility text not null default 'private' check (visibility in ('public', 'private', 'class')),
  status text not null default 'published' check (status in ('draft', 'published', 'archived', 'deleted')),
  allow_copy boolean not null default true,
  version integer not null default 0,
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_sets_owner_idx on public.study_sets (owner_id);
create index study_sets_public_idx on public.study_sets (published_at desc) where visibility = 'public' and status = 'published';

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.study_sets (id) on delete cascade,
  position integer not null default 0,
  term text not null default '' check (char_length(term) <= 500),
  definition text not null default '' check (char_length(definition) <= 500),
  example text check (char_length(example) <= 1000),
  image_path text,
  audio_path text,
  status text not null default 'active' check (status in ('active', 'archived', 'deleted')),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index flashcards_set_idx on public.flashcards (set_id, position);

-- har saqlashda nusxa: topshiriqlar eski natijani o'sha versiyaga bog'laydi
create table public.study_set_versions (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references public.study_sets (id) on delete cascade,
  version integer not null,
  title text not null,
  description text not null default '',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (set_id, version)
);
create table public.version_cards (
  version_id uuid not null references public.study_set_versions (id) on delete cascade,
  card_id uuid not null,
  position integer not null default 0,
  term text not null,
  definition text not null,
  example text,
  primary key (version_id, card_id)
);

-- aniq odamga berilgan ruxsat. Qator bo'lishi = ko'rish huquqi.
create table public.study_set_shares (
  set_id uuid not null references public.study_sets (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  can_study boolean not null default true,
  can_copy boolean not null default false,
  can_manage boolean not null default false,
  can_edit boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (set_id, user_id)
);
create index study_set_shares_user_idx on public.study_set_shares (user_id);

-- ---------- shaxsiy tartib ----------
create table public.folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- foydalanuvchining shu to'plamga shaxsiy belgilari (asosiy papka, sevimli, statistika)
create table public.user_sets (
  user_id uuid not null references public.profiles (id) on delete cascade,
  set_id uuid not null references public.study_sets (id) on delete cascade,
  folder_id uuid references public.folders (id) on delete set null,
  favorite boolean not null default false,
  last_opened_at timestamptz,
  study_count integer not null default 0 check (study_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, set_id)
);

create table public.folder_shortcuts (
  folder_id uuid not null references public.folders (id) on delete cascade,
  set_id uuid not null references public.study_sets (id) on delete cascade,
  primary key (folder_id, set_id)
);

-- ---------- o'rganish ----------
create table public.user_card_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  card_id uuid not null references public.flashcards (id) on delete cascade,
  box smallint not null default 0 check (box between 0 and 5),
  next_review timestamptz not null default now(),
  right_count integer not null default 0 check (right_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  streak integer not null default 0 check (streak >= 0),
  starred boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, card_id)
);

-- Reytingga ta'sir qiladi: faqat submit_attempt() orqali yoziladi (server tekshiruvi).
create table public.study_attempts (
  id uuid primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  set_id uuid references public.study_sets (id) on delete set null,
  set_version integer not null default 0,
  mode text not null check (mode in ('flashcards', 'learn', 'test', 'match', 'blast', 'blocks', 'charms')),
  score integer not null,
  max_score integer not null,
  correct integer not null,
  wrong integer not null,
  duration_ms integer not null,
  pairs integer check (pairs between 1 and 20),
  status text not null default 'ok' check (status in ('ok', 'suspicious', 'rejected')),
  completed_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index study_attempts_user_idx on public.study_attempts (user_id, created_at desc);
create index study_attempts_set_idx on public.study_attempts (set_id, mode, duration_ms);

-- ---------- nazorat ----------
create table public.moderation_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  set_id uuid not null references public.study_sets (id) on delete cascade,
  type text not null check (type in ('inappropriate', 'spam', 'copyright', 'misleading', 'harassment')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (reporter_id, set_id, type)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  target_type text not null,
  target_id text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- updated_at
do $$
declare t text;
begin
  foreach t in array array['profiles', 'user_roles', 'study_sets', 'flashcards', 'folders', 'user_sets', 'user_card_progress'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
  end loop;
end $$;
