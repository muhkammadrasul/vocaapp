-- StudyCards schema. Run in Supabase: SQL Editor -> New query -> paste -> Run.
create extension if not exists "pgcrypto";

create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  color text,
  created_at timestamptz default now()
);

create table if not exists folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table if not exists sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text default '',
  is_public boolean default false,
  folder_id uuid references folders(id) on delete set null,
  term_lang text default 'en-US',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists cards (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references sets(id) on delete cascade,
  term text not null,
  definition text not null,
  image_url text,
  position int default 0
);
create index if not exists cards_set_idx on cards(set_id, position);

create table if not exists card_progress (
  user_id uuid not null references auth.users on delete cascade,
  card_id uuid not null references cards(id) on delete cascade,
  box int default 0,
  next_review timestamptz default now(),
  correct_count int default 0,
  wrong_count int default 0,
  primary key (user_id, card_id)
);

create table if not exists test_results (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  set_id uuid not null references sets(id) on delete cascade,
  score int not null,
  total int not null,
  taken_at timestamptz default now()
);

create table if not exists match_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  set_id uuid not null references sets(id) on delete cascade,
  time_ms int not null,
  created_at timestamptz default now()
);
create index if not exists match_scores_idx on match_scores(set_id, time_ms);

create table if not exists streaks (
  user_id uuid primary key references auth.users on delete cascade,
  last_study_date date,
  count int default 0
);

-- Row level security -------------------------------------------------------
alter table profiles enable row level security;
alter table folders enable row level security;
alter table sets enable row level security;
alter table cards enable row level security;
alter table card_progress enable row level security;
alter table test_results enable row level security;
alter table match_scores enable row level security;
alter table streaks enable row level security;

create policy "profiles readable" on profiles for select using (true);
create policy "profiles insert own" on profiles for insert with check (auth.uid() = id);
create policy "profiles update own" on profiles for update using (auth.uid() = id);

create policy "folders own" on folders for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "sets read" on sets for select using (is_public or owner_id = auth.uid());
create policy "sets insert own" on sets for insert with check (owner_id = auth.uid());
create policy "sets update own" on sets for update using (owner_id = auth.uid());
create policy "sets delete own" on sets for delete using (owner_id = auth.uid());

create policy "cards read" on cards for select using (
  exists (select 1 from sets s where s.id = cards.set_id and (s.is_public or s.owner_id = auth.uid()))
);
create policy "cards write own" on cards for all using (
  exists (select 1 from sets s where s.id = cards.set_id and s.owner_id = auth.uid())
) with check (
  exists (select 1 from sets s where s.id = cards.set_id and s.owner_id = auth.uid())
);

create policy "progress own" on card_progress for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tests own" on test_results for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "match read" on match_scores for select using (true);
create policy "match insert own" on match_scores for insert with check (auth.uid() = user_id);
create policy "streaks own" on streaks for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
