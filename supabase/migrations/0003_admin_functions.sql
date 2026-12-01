-- Admin: aggregate-only access. No farm financial or health content is exposed.

create or replace function public.admin_platform_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total_users',      (select count(*) from profiles),
    'total_farmers',    (select count(*) from profiles where role = 'farmer'),
    'suspended_users',  (select count(*) from profiles where status = 'suspended'),
    'total_farms',      (select count(*) from farms),
    'total_livestock',  (select count(*) from livestock),
    'active_users_7d',  (select count(*) from profiles where last_seen_at > now() - interval '7 days'),
    'new_users_30d',    (select count(*) from profiles where created_at > now() - interval '30 days')
  );
end $$;

-- Recent activity: action + entity type only; never farm content.
create or replace function public.admin_recent_activity(p_limit int default 25)
returns table (id uuid, action text, entity_type text, user_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select a.id, a.action, a.entity_type, p.full_name, a.created_at
    from activity_logs a left join profiles p on p.id = a.user_id
    order by a.created_at desc
    limit least(p_limit, 100);
end $$;

-- Secure admin promotion: run manually in the Supabase SQL editor (postgres role) only.
-- Not callable by API roles.
create or replace function public.promote_to_admin(p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set role = 'admin' where lower(email) = lower(p_email);
  if not found then raise exception 'no profile with email %', p_email; end if;
end $$;
revoke all on function public.promote_to_admin(text) from public, anon, authenticated, service_role;

-- Functions are executable by PUBLIC by default, so revoke from PUBLIC (not just anon) for defence in depth.
revoke execute on function public.admin_platform_stats() from public, anon;
revoke execute on function public.admin_recent_activity(int) from public, anon;
grant execute on function public.admin_platform_stats() to authenticated;
grant execute on function public.admin_recent_activity(int) to authenticated;
