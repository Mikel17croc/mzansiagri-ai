-- Private bucket for animal photos. Object path convention: <farm_id>/<animal-or-random>.<ext>
-- Access is enforced with the same farm-membership helpers as the tables.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('livestock-photos', 'livestock-photos', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy photos_select on storage.objects for select to authenticated
  using (bucket_id = 'livestock-photos' and public.is_farm_member(((storage.foldername(name))[1])::uuid));
create policy photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'livestock-photos' and public.can_write_farm(((storage.foldername(name))[1])::uuid));
create policy photos_update on storage.objects for update to authenticated
  using (bucket_id = 'livestock-photos' and public.can_write_farm(((storage.foldername(name))[1])::uuid));
create policy photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'livestock-photos' and public.can_write_farm(((storage.foldername(name))[1])::uuid));
