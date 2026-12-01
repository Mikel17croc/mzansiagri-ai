-- MzansiAgri AI: core schema
create extension if not exists "pgcrypto";

-- Shared updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ENUM-like domains via CHECK constraints keep migrations simple.

-- 1. profiles (1:1 with auth.users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null,
  phone text,
  role text not null default 'farmer' check (role in ('farmer','admin')),
  status text not null default 'active' check (status in ('active','suspended')),
  last_seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. farms
create table public.farms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 150),
  province text not null check (province in (
    'Eastern Cape','Free State','Gauteng','KwaZulu-Natal','Limpopo',
    'Mpumalanga','Northern Cape','North West','Western Cape')),
  municipality text,
  location text,
  size_hectares numeric(12,2) check (size_hectares is null or size_hectares >= 0),
  description text,
  livestock_categories text[] not null default '{goats}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_farms_owner on public.farms(owner_id);
create trigger trg_farms_updated before update on public.farms
  for each row execute function public.set_updated_at();

-- 3. farm_members (owner is also inserted as member 'owner' by trigger)
create table public.farm_members (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'manager' check (member_role in ('owner','manager','viewer')),
  created_at timestamptz not null default now(),
  unique (farm_id, user_id)
);
create index idx_farm_members_user on public.farm_members(user_id);

create or replace function public.add_owner_as_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.farm_members(farm_id, user_id, member_role)
  values (new.id, new.owner_id, 'owner')
  on conflict do nothing;
  return new;
end $$;
create trigger trg_farm_owner_member after insert on public.farms
  for each row execute function public.add_owner_as_member();

-- 4. livestock
create table public.livestock (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  tag_id text not null check (char_length(tag_id) between 1 and 50),
  name text,
  species text not null default 'goat' check (species in ('goat','cattle','sheep','other')),
  breed text not null default 'Other' check (breed in (
    'Boer Goat','Kalahari Red','Savanna Goat','Indigenous Veld Goat','Saanen','Toggenburg','Other')),
  sex text not null check (sex in ('female','male')),
  date_of_birth date,
  acquisition_date date,
  acquisition_source text,
  current_weight_kg numeric(7,2) check (current_weight_kg is null or current_weight_kg > 0),
  description text,
  mother_id uuid references public.livestock(id) on delete set null,
  father_id uuid references public.livestock(id) on delete set null,
  ownership_status text not null default 'owned' check (ownership_status in ('owned','leased','shared')),
  photo_url text,
  notes text,
  status text not null default 'active' check (status in ('active','sold','deceased','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- duplicate-ID prevention per farm
  constraint uq_livestock_farm_tag unique (farm_id, tag_id),
  constraint chk_not_own_parent check (mother_id is distinct from id and father_id is distinct from id),
  constraint chk_acq_after_birth check (
    date_of_birth is null or acquisition_date is null or acquisition_date >= date_of_birth)
);
create index idx_livestock_farm on public.livestock(farm_id);
create index idx_livestock_status on public.livestock(farm_id, status);
create index idx_livestock_mother on public.livestock(mother_id);
create index idx_livestock_father on public.livestock(father_id);
create trigger trg_livestock_updated before update on public.livestock
  for each row execute function public.set_updated_at();

-- 5. breeding_records
create table public.breeding_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  female_id uuid not null references public.livestock(id) on delete cascade,
  male_id uuid not null references public.livestock(id) on delete cascade,
  mating_date date not null,
  -- estimate only: mating_date + 150 days (computed by backend, stored for querying)
  expected_kidding_date date not null,
  pregnancy_confirmed boolean not null default false,
  pregnancy_confirmed_date date,
  actual_birth_date date,
  kids_born integer check (kids_born is null or kids_born >= 0),
  complications text,
  outcome text not null default 'pending' check (outcome in ('pending','pregnant','kidded','not_pregnant','aborted','lost')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_diff_animals check (female_id <> male_id),
  constraint chk_birth_after_mating check (actual_birth_date is null or actual_birth_date > mating_date)
);
create index idx_breeding_farm on public.breeding_records(farm_id);
create index idx_breeding_female on public.breeding_records(female_id);
create index idx_breeding_expected on public.breeding_records(farm_id, expected_kidding_date);
create trigger trg_breeding_updated before update on public.breeding_records
  for each row execute function public.set_updated_at();

-- 6. breeding_offspring
create table public.breeding_offspring (
  id uuid primary key default gen_random_uuid(),
  breeding_id uuid not null references public.breeding_records(id) on delete cascade,
  livestock_id uuid not null references public.livestock(id) on delete cascade,
  birth_weight_kg numeric(5,2) check (birth_weight_kg is null or birth_weight_kg > 0),
  survived boolean not null default true,
  created_at timestamptz not null default now(),
  unique (breeding_id, livestock_id)
);
create index idx_offspring_breeding on public.breeding_offspring(breeding_id);
create index idx_offspring_livestock on public.breeding_offspring(livestock_id);

-- 7. health_records
create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  livestock_id uuid not null references public.livestock(id) on delete cascade,
  record_type text not null check (record_type in (
    'vaccination','deworming','vet_visit','treatment','disease','observation')),
  title text not null check (char_length(title) between 1 and 200),
  symptoms text,
  medication text,
  dosage text,
  record_date date not null,
  follow_up_date date,
  needs_attention boolean not null default false,
  vet_name text,
  vet_notes text,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chk_followup_after check (follow_up_date is null or follow_up_date >= record_date)
);
create index idx_health_farm on public.health_records(farm_id);
create index idx_health_animal on public.health_records(livestock_id, record_date desc);
create index idx_health_followup on public.health_records(farm_id, follow_up_date) where resolved = false;
create trigger trg_health_updated before update on public.health_records
  for each row execute function public.set_updated_at();

-- 8. financial_transactions
create table public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  livestock_id uuid references public.livestock(id) on delete set null,
  type text not null check (type in ('income','expense')),
  category text not null check (category in (
    'livestock_sales','breeding_services','milk_sales','other_income',
    'animal_feed','veterinary','medication','livestock_purchases',
    'infrastructure','labour','transport','equipment','other_expense')),
  description text,
  amount_zar numeric(14,2) not null check (amount_zar > 0),
  transaction_date date not null,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- category must match type
  constraint chk_category_matches_type check (
    (type = 'income' and category in ('livestock_sales','breeding_services','milk_sales','other_income'))
    or
    (type = 'expense' and category in ('animal_feed','veterinary','medication','livestock_purchases',
      'infrastructure','labour','transport','equipment','other_expense'))
  )
);
create index idx_fin_farm_date on public.financial_transactions(farm_id, transaction_date desc);
create index idx_fin_type on public.financial_transactions(farm_id, type, category);
create trigger trg_fin_updated before update on public.financial_transactions
  for each row execute function public.set_updated_at();

-- 9. feed_records
create table public.feed_records (
  id uuid primary key default gen_random_uuid(),
  farm_id uuid not null references public.farms(id) on delete cascade,
  feed_type text not null,
  quantity_kg numeric(10,2) not null check (quantity_kg > 0),
  cost_zar numeric(12,2) check (cost_zar is null or cost_zar >= 0),
  feed_date date not null,
  notes text,
  created_at timestamptz not null default now()
);
create index idx_feed_farm_date on public.feed_records(farm_id, feed_date desc);

-- 10. notifications
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  farm_id uuid references public.farms(id) on delete cascade,
  type text not null check (type in (
    'breeding','kidding','vaccination','deworming','vet_followup','general')),
  title text not null,
  message text,
  due_date date,
  is_read boolean not null default false,
  -- dedupe key so reminder generation is idempotent
  source_key text,
  created_at timestamptz not null default now(),
  unique (user_id, source_key)
);
create index idx_notif_user on public.notifications(user_id, is_read, due_date);

-- 11. ai_conversations
create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  farm_id uuid references public.farms(id) on delete set null,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index idx_ai_conv_user on public.ai_conversations(user_id, updated_at desc);
create trigger trg_ai_conv_updated before update on public.ai_conversations
  for each row execute function public.set_updated_at();

-- 12. ai_messages
create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index idx_ai_msg_conv on public.ai_messages(conversation_id, created_at);

-- 13. activity_logs (no farm content stored; metadata only)
create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  farm_id uuid references public.farms(id) on delete set null,
  action text not null,
  entity_type text,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index idx_activity_created on public.activity_logs(created_at desc);
create index idx_activity_user on public.activity_logs(user_id, created_at desc);

-- Auto-create profile when a user signs up (role is ALWAYS 'farmer' here)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_farm text;
begin
  insert into public.profiles(id, full_name, email, phone)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
    new.email,
    new.raw_user_meta_data->>'phone'
  );
  v_farm := nullif(new.raw_user_meta_data->>'farm_name','');
  if v_farm is not null then
    insert into public.farms(owner_id, name, province)
    values (new.id, v_farm, 'Gauteng');  -- user edits province on the farm page
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
