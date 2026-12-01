-- MzansiAgri AI: Row Level Security
-- Principle: farm data is visible only to farm members. Admins get NO policy on farm data;
-- they see aggregates only through SECURITY DEFINER functions (0003).

-- ---------- helper functions ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and status = 'active');
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

create or replace function public.is_farm_member(p_farm uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_user() and exists (
    select 1 from public.farm_members
    where farm_id = p_farm and user_id = auth.uid());
$$;

-- owner/manager may write; viewer is read-only
create or replace function public.can_write_farm(p_farm uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_user() and exists (
    select 1 from public.farm_members
    where farm_id = p_farm and user_id = auth.uid()
      and member_role in ('owner','manager'));
$$;

create or replace function public.is_farm_owner(p_farm uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_active_user() and exists (
    select 1 from public.farms where id = p_farm and owner_id = auth.uid());
$$;

-- Livestock belongs to farm: used by health/breeding checks
create or replace function public.livestock_farm(p_animal uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select farm_id from public.livestock where id = p_animal;
$$;

-- ---------- enable RLS everywhere ----------
alter table public.profiles               enable row level security;
alter table public.farms                  enable row level security;
alter table public.farm_members           enable row level security;
alter table public.livestock              enable row level security;
alter table public.breeding_records       enable row level security;
alter table public.breeding_offspring     enable row level security;
alter table public.health_records         enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.feed_records           enable row level security;
alter table public.notifications          enable row level security;
alter table public.ai_conversations       enable row level security;
alter table public.ai_messages            enable row level security;
alter table public.activity_logs          enable row level security;

-- ---------- profiles ----------
create policy profiles_select_own on public.profiles
  for select using (id = auth.uid());
create policy profiles_select_admin on public.profiles
  for select using (public.is_admin());
create policy profiles_update_own on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
-- no INSERT policy (trigger creates rows) and no DELETE policy for clients.

-- Block privilege escalation: role/status/email/id are immutable for normal clients.
create or replace function public.protect_profile_columns()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- service_role (backend) and direct DB sessions (auth.uid() is null) may change anything
  if auth.uid() is not null and coalesce(auth.role(), '') <> 'service_role' then
    if new.id    is distinct from old.id    then raise exception 'profile id is immutable'; end if;
    if new.role  is distinct from old.role  then raise exception 'role cannot be changed by users'; end if;
    if new.status is distinct from old.status then raise exception 'status cannot be changed by users'; end if;
    if new.email is distinct from old.email then raise exception 'email is managed by authentication'; end if;
  end if;
  return new;
end $$;
create trigger trg_protect_profile before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- ---------- farms ----------
create policy farms_select on public.farms
  for select using (public.is_farm_member(id));
create policy farms_insert on public.farms
  for insert with check (owner_id = auth.uid() and public.is_active_user());
create policy farms_update on public.farms
  for update using (public.is_farm_owner(id)) with check (owner_id = auth.uid());
create policy farms_delete on public.farms
  for delete using (public.is_farm_owner(id));

-- ---------- farm_members ----------
create policy members_select on public.farm_members
  for select using (user_id = auth.uid() or public.is_farm_owner(farm_id));
create policy members_insert on public.farm_members
  for insert with check (public.is_farm_owner(farm_id));
create policy members_update on public.farm_members
  for update using (public.is_farm_owner(farm_id)) with check (public.is_farm_owner(farm_id));
create policy members_delete on public.farm_members
  for delete using (public.is_farm_owner(farm_id) and user_id <> auth.uid());

-- ---------- livestock ----------
create policy livestock_select on public.livestock
  for select using (public.is_farm_member(farm_id));
create policy livestock_insert on public.livestock
  for insert with check (public.can_write_farm(farm_id)
    and (mother_id is null or public.livestock_farm(mother_id) = farm_id)
    and (father_id is null or public.livestock_farm(father_id) = farm_id));
create policy livestock_update on public.livestock
  for update using (public.can_write_farm(farm_id))
  with check (public.can_write_farm(farm_id)
    and (mother_id is null or public.livestock_farm(mother_id) = farm_id)
    and (father_id is null or public.livestock_farm(father_id) = farm_id));
create policy livestock_delete on public.livestock
  for delete using (public.can_write_farm(farm_id));

-- ---------- breeding_records ----------
create policy breeding_select on public.breeding_records
  for select using (public.is_farm_member(farm_id));
create policy breeding_insert on public.breeding_records
  for insert with check (public.can_write_farm(farm_id)
    and public.livestock_farm(female_id) = farm_id
    and public.livestock_farm(male_id) = farm_id);
create policy breeding_update on public.breeding_records
  for update using (public.can_write_farm(farm_id))
  with check (public.can_write_farm(farm_id)
    and public.livestock_farm(female_id) = farm_id
    and public.livestock_farm(male_id) = farm_id);
create policy breeding_delete on public.breeding_records
  for delete using (public.can_write_farm(farm_id));

-- ---------- breeding_offspring (farm resolved via parent record) ----------
create or replace function public.breeding_farm(p_breeding uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select farm_id from public.breeding_records where id = p_breeding;
$$;
create policy offspring_select on public.breeding_offspring
  for select using (public.is_farm_member(public.breeding_farm(breeding_id)));
create policy offspring_insert on public.breeding_offspring
  for insert with check (public.can_write_farm(public.breeding_farm(breeding_id))
    and public.livestock_farm(livestock_id) = public.breeding_farm(breeding_id));
create policy offspring_update on public.breeding_offspring
  for update using (public.can_write_farm(public.breeding_farm(breeding_id)))
  with check (public.can_write_farm(public.breeding_farm(breeding_id)));
create policy offspring_delete on public.breeding_offspring
  for delete using (public.can_write_farm(public.breeding_farm(breeding_id)));

-- ---------- health_records ----------
create policy health_select on public.health_records
  for select using (public.is_farm_member(farm_id));
create policy health_insert on public.health_records
  for insert with check (public.can_write_farm(farm_id)
    and public.livestock_farm(livestock_id) = farm_id);
create policy health_update on public.health_records
  for update using (public.can_write_farm(farm_id))
  with check (public.can_write_farm(farm_id) and public.livestock_farm(livestock_id) = farm_id);
create policy health_delete on public.health_records
  for delete using (public.can_write_farm(farm_id));

-- ---------- financial_transactions ----------
create policy fin_select on public.financial_transactions
  for select using (public.is_farm_member(farm_id));
create policy fin_insert on public.financial_transactions
  for insert with check (public.can_write_farm(farm_id)
    and (livestock_id is null or public.livestock_farm(livestock_id) = farm_id));
create policy fin_update on public.financial_transactions
  for update using (public.can_write_farm(farm_id))
  with check (public.can_write_farm(farm_id)
    and (livestock_id is null or public.livestock_farm(livestock_id) = farm_id));
create policy fin_delete on public.financial_transactions
  for delete using (public.can_write_farm(farm_id));

-- ---------- feed_records ----------
create policy feed_select on public.feed_records
  for select using (public.is_farm_member(farm_id));
create policy feed_insert on public.feed_records
  for insert with check (public.can_write_farm(farm_id));
create policy feed_update on public.feed_records
  for update using (public.can_write_farm(farm_id)) with check (public.can_write_farm(farm_id));
create policy feed_delete on public.feed_records
  for delete using (public.can_write_farm(farm_id));

-- ---------- notifications (per user) ----------
create policy notif_select on public.notifications
  for select using (user_id = auth.uid());
create policy notif_update on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications
  for delete using (user_id = auth.uid());
-- inserts only by backend (service role bypasses RLS)

-- ---------- AI conversations / messages (strictly per user) ----------
create policy aiconv_select on public.ai_conversations
  for select using (user_id = auth.uid());
create policy aiconv_insert on public.ai_conversations
  for insert with check (user_id = auth.uid()
    and (farm_id is null or public.is_farm_member(farm_id)));
create policy aiconv_update on public.ai_conversations
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy aiconv_delete on public.ai_conversations
  for delete using (user_id = auth.uid());

create or replace function public.conversation_owner(p_conv uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select user_id from public.ai_conversations where id = p_conv;
$$;
create policy aimsg_select on public.ai_messages
  for select using (public.conversation_owner(conversation_id) = auth.uid());
create policy aimsg_insert on public.ai_messages
  for insert with check (public.conversation_owner(conversation_id) = auth.uid());
-- messages are immutable for clients: no update/delete policy

-- ---------- activity_logs ----------
-- Users can read their own metadata trail; writes come from backend only.
create policy activity_select_own on public.activity_logs
  for select using (user_id = auth.uid());
-- Admin sees platform activity via the SECURITY DEFINER function in 0003 (metadata only).

-- ---------- hard privilege hygiene ----------
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon;
grant usage on schema public to authenticated, service_role;
