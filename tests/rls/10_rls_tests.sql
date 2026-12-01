-- RLS / security tests. Every check RAISES on failure; psql runs with ON_ERROR_STOP so any failure aborts.
create schema test;
grant usage on schema test to authenticated, anon;

create function test.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'PASS: %', msg;
end $$;

-- Expect the statement to fail (any error). Optionally match a fragment of the message.
create function test.raises(stmt text, msg text, frag text default null) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if frag is not null and sqlerrm not ilike '%' || frag || '%' then
      raise exception 'FAIL: % (wrong error: %)', msg, sqlerrm;
    end if;
    raise notice 'PASS: % [%]', msg, left(sqlerrm, 60);
    return;
  end;
  raise exception 'FAIL: % (statement succeeded but should have been blocked)', msg;
end $$;

-- Rows affected by a write that RLS should have hidden.
create function test.rows_affected(stmt text) returns bigint language plpgsql as $$
declare n bigint; begin execute stmt; get diagnostics n = row_count; return n; end $$;

grant execute on all functions in schema test to authenticated, anon;

-- ---------- fixtures (as superuser) ----------
insert into auth.users(id,email,raw_user_meta_data) values
 ('aaaaaaaa-0000-0000-0000-000000000001','alice@farm.test','{"full_name":"Alice","farm_name":"Alice Farm"}'),
 ('bbbbbbbb-0000-0000-0000-000000000002','bob@farm.test','{"full_name":"Bob","farm_name":"Bob Farm"}'),
 ('cccccccc-0000-0000-0000-000000000003','admin@farm.test','{"full_name":"Admin"}'),
 ('dddddddd-0000-0000-0000-000000000004','sue@farm.test','{"full_name":"Suspended Sue","farm_name":"Sue Farm"}'),
 ('eeeeeeee-0000-0000-0000-000000000005','vic@farm.test','{"full_name":"Viewer Vic"}');

select public.promote_to_admin('admin@farm.test');
update public.profiles set status='suspended' where email='sue@farm.test';

do $$
declare fa uuid; fb uuid; role_a text;
begin
  select id into fa from farms where owner_id='aaaaaaaa-0000-0000-0000-000000000001';
  select id into fb from farms where owner_id='bbbbbbbb-0000-0000-0000-000000000002';
  perform test.ok(fa is not null and fb is not null, 'registration trigger created a farm for farm_name users');
  select role into role_a from profiles where email='alice@farm.test';
  perform test.ok(role_a='farmer', 'new accounts always start as farmer');
  -- animals and records in each farm, plus Vic as a read-only member of Alice's farm
  insert into livestock(id,farm_id,tag_id,sex,breed) values
    ('a1000000-0000-0000-0000-000000000001',fa,'A-DOE-1','female','Boer Goat'),
    ('a1000000-0000-0000-0000-000000000002',fa,'A-BUCK-1','male','Boer Goat'),
    ('b1000000-0000-0000-0000-000000000001',fb,'B-DOE-1','female','Kalahari Red'),
    ('b1000000-0000-0000-0000-000000000002',fb,'B-BUCK-1','male','Kalahari Red');
  insert into financial_transactions(farm_id,type,category,amount_zar,transaction_date) values
    (fa,'income','livestock_sales',5000,current_date),(fb,'expense','animal_feed',1200.50,current_date);
  insert into health_records(farm_id,livestock_id,record_type,title,record_date)
    values (fa,'a1000000-0000-0000-0000-000000000001','vaccination','CDT',current_date);
  insert into farm_members(farm_id,user_id,member_role) values (fa,'eeeeeeee-0000-0000-0000-000000000005','viewer');
  insert into ai_conversations(id,user_id,title) values ('c0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','Alice chat');
  insert into notifications(user_id,type,title,source_key) values
    ('aaaaaaaa-0000-0000-0000-000000000001','general','for alice','k1'),('bbbbbbbb-0000-0000-0000-000000000002','general','for bob','k2');
end $$;

-- ---------- Alice (farmer A) ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000001'; set local request.jwt.claim.role = 'authenticated';
do $$
declare fa uuid; fb uuid; n bigint;
begin
  select id into fa from farms where name='Alice Farm';
  select id into fb from farms where name='Bob Farm';   -- invisible to Alice
  perform test.ok(fb is null, 'A cannot see B''s farm');
  perform test.ok((select count(*) from farms)=1, 'A sees exactly her own farm');
  perform test.ok((select count(*) from livestock)=2, 'A sees only her own livestock');
  perform test.ok((select count(*) from financial_transactions)=1, 'A sees only her own finances');
  perform test.ok((select count(*) from health_records)=1, 'A sees her own health records');
  perform test.ok((select count(*) from profiles)=1, 'A can read only her own profile');
  perform test.ok((select count(*) from notifications)=1, 'A sees only her own notifications');
  perform test.ok((select count(*) from ai_conversations)=1, 'A sees her own AI conversation');

  -- write attacks against Bob's data (uses fixed IDs since A cannot look them up)
  perform test.ok(test.rows_affected($q$update livestock set name='hacked' where id='b1000000-0000-0000-0000-000000000001'$q$)=0, 'A cannot update B''s animal (0 rows)');
  perform test.ok(test.rows_affected($q$delete from livestock where id='b1000000-0000-0000-0000-000000000002'$q$)=0, 'A cannot delete B''s animal (0 rows)');
  perform test.ok(test.rows_affected($q$delete from financial_transactions where farm_id <> (select id from farms limit 1)$q$)=0, 'A cannot delete B''s transactions');
  perform test.raises(format($q$insert into livestock(farm_id,tag_id,sex) values ((select id from farms where name='Bob Farm' union select 'bbbbbbbb-1111-1111-1111-111111111111'::uuid limit 1),'X','male')$q$), 'A cannot insert livestock into a farm she doesn''t belong to');
  perform test.raises($q$insert into farms(owner_id,name,province) values ('bbbbbbbb-0000-0000-0000-000000000002','Stolen','Gauteng')$q$, 'A cannot create a farm owned by B');

  -- own-farm writes work
  insert into livestock(farm_id,tag_id,sex) values (fa,'A-NEW','female');
  perform test.ok(true, 'A can add livestock to her own farm');
  perform test.raises(format($q$insert into livestock(farm_id,tag_id,sex) values (%L,'A-NEW','female')$q$, fa), 'duplicate animal tag within a farm is rejected', 'duplicate');
  insert into financial_transactions(farm_id,type,category,amount_zar,transaction_date) values (fa,'expense','labour',300,current_date);
  perform test.ok(true, 'A can record a transaction on her own farm');
  perform test.raises(format($q$insert into financial_transactions(farm_id,type,category,amount_zar,transaction_date) values (%L,'income','animal_feed',10,current_date)$q$, fa), 'income cannot use an expense category');
  perform test.raises(format($q$insert into financial_transactions(farm_id,type,category,amount_zar,transaction_date) values (%L,'income','milk_sales',-5,current_date)$q$, fa), 'negative amounts are rejected');

  -- cross-farm references
  perform test.raises(format($q$insert into livestock(farm_id,tag_id,sex,mother_id) values (%L,'KID','female','b1000000-0000-0000-0000-000000000001')$q$, fa), 'cannot use another farm''s animal as a parent');
  perform test.raises(format($q$insert into breeding_records(farm_id,female_id,male_id,mating_date,expected_kidding_date) values (%L,'b1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002',current_date,current_date+150)$q$, fa), 'cannot breed with another farm''s animal');
  insert into breeding_records(farm_id,female_id,male_id,mating_date,expected_kidding_date) values (fa,'a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000002',current_date,current_date+150);
  perform test.ok(true, 'A can record a valid breeding for her own animals');
  perform test.raises(format($q$insert into breeding_records(farm_id,female_id,male_id,mating_date,expected_kidding_date) values (%L,'a1000000-0000-0000-0000-000000000001','a1000000-0000-0000-0000-000000000001',current_date,current_date+150)$q$, fa), 'an animal cannot mate with itself');
  perform test.raises(format($q$insert into health_records(farm_id,livestock_id,record_type,title,record_date) values (%L,'b1000000-0000-0000-0000-000000000001','vaccination','x',current_date)$q$, fa), 'cannot attach health records to another farm''s animal');

  -- privilege escalation
  perform test.raises($q$update profiles set role='admin' where id='aaaaaaaa-0000-0000-0000-000000000001'$q$, 'user cannot promote self to admin', 'role cannot be changed');
  perform test.raises($q$update profiles set status='suspended' where id='aaaaaaaa-0000-0000-0000-000000000001'$q$, 'user cannot change own status', 'status cannot be changed');
  perform test.raises($q$update profiles set email='x@y.z' where id='aaaaaaaa-0000-0000-0000-000000000001'$q$, 'user cannot change own email', 'email');
  update profiles set full_name='Alice Updated', phone='0821234567' where id='aaaaaaaa-0000-0000-0000-000000000001';
  perform test.ok((select full_name from profiles)='Alice Updated', 'user CAN update own name/phone');
  perform test.ok(test.rows_affected($q$update profiles set full_name='pwn' where id='bbbbbbbb-0000-0000-0000-000000000002'$q$)=0, 'user cannot edit another profile');
  perform test.raises($q$select public.admin_platform_stats()$q$, 'farmer cannot call admin stats function', 'forbidden');
  perform test.raises($q$select public.promote_to_admin('alice@farm.test')$q$, 'farmer cannot call promote_to_admin', 'permission denied');

  -- notifications are backend-written only; AI chats are private
  perform test.raises($q$insert into notifications(user_id,type,title) values ('aaaaaaaa-0000-0000-0000-000000000001','general','self-made')$q$, 'clients cannot insert notifications directly');
  perform test.raises($q$insert into ai_messages(conversation_id,role,content) select id,'user','x' from ai_conversations where false union all select 'c0000000-0000-0000-0000-00000000000a'::uuid,'bogus','x'$q$, 'invalid message role rejected');
  perform test.raises($q$insert into activity_logs(user_id,action) values ('aaaaaaaa-0000-0000-0000-000000000001','forged')$q$, 'clients cannot write activity logs');
end $$;
rollback;

-- ---------- Bob ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002'; set local request.jwt.claim.role = 'authenticated';
do $$
begin
  perform test.ok((select count(*) from farms)=1 and (select count(*) from farms where name='Bob Farm')=1, 'B sees only Bob Farm');
  perform test.ok((select count(*) from livestock where tag_id like 'A-%')=0, 'B cannot see A''s animals');
  perform test.ok((select count(*) from financial_transactions where amount_zar=5000)=0, 'B cannot see A''s income');
  perform test.ok((select count(*) from health_records)=0, 'B cannot see A''s health records');
  perform test.ok((select count(*) from ai_conversations)=0, 'B cannot see A''s AI conversations');
  perform test.raises($q$insert into ai_messages(conversation_id,role,content) values ('c0000000-0000-0000-0000-00000000000a','user','injected')$q$, 'B cannot write into A''s AI conversation');
  perform test.ok(test.rows_affected($q$delete from ai_conversations where id='c0000000-0000-0000-0000-00000000000a'$q$)=0, 'B cannot delete A''s AI conversation');
  perform test.ok((select count(*) from notifications)=1, 'B sees only his own notification');
  perform test.ok(test.rows_affected($q$update notifications set is_read=true where title='for alice'$q$)=0, 'B cannot touch A''s notifications');
  -- B can reuse the same tag as A (uniqueness is per farm)
  insert into livestock(farm_id,tag_id,sex) select id,'A-DOE-1','female' from farms;
  perform test.ok(true, 'same tag allowed on a different farm');
end $$;
rollback;

-- ---------- Vic: read-only member of Alice's farm ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'eeeeeeee-0000-0000-0000-000000000005'; set local request.jwt.claim.role = 'authenticated';
do $$
begin
  perform test.ok((select count(*) from livestock)=2, 'viewer can read the farm''s livestock');
  perform test.raises($q$insert into livestock(farm_id,tag_id,sex) select id,'V-1','male' from farms$q$, 'viewer cannot add livestock');
  perform test.ok(test.rows_affected($q$update livestock set name='v'$q$)=0, 'viewer cannot edit livestock');
  perform test.ok(test.rows_affected($q$delete from financial_transactions$q$)=0, 'viewer cannot delete transactions');
  perform test.ok(test.rows_affected($q$update farms set name='mine'$q$)=0, 'viewer cannot edit the farm');
end $$;
rollback;

-- ---------- Suspended user ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'dddddddd-0000-0000-0000-000000000004'; set local request.jwt.claim.role = 'authenticated';
do $$
begin
  perform test.ok((select count(*) from farms)=0, 'suspended user loses access to their own farm');
  perform test.raises($q$insert into farms(owner_id,name,province) values ('dddddddd-0000-0000-0000-000000000004','New','Gauteng')$q$, 'suspended user cannot create farms');
end $$;
rollback;

-- ---------- Administrator ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'cccccccc-0000-0000-0000-000000000003'; set local request.jwt.claim.role = 'authenticated';
do $$
declare s jsonb;
begin
  s := public.admin_platform_stats();
  perform test.ok((s->>'total_users')::int=5 and (s->>'total_farms')::int=3 and (s->>'total_livestock')::int=4, 'admin gets correct platform aggregates');
  perform test.ok((select count(*) from profiles)=5, 'admin can list all profiles');
  perform test.ok((select count(*) from farms)=0, 'admin CANNOT read farmers'' farms');
  perform test.ok((select count(*) from livestock)=0, 'admin CANNOT read livestock');
  perform test.ok((select count(*) from financial_transactions)=0, 'admin CANNOT read private finances');
  perform test.ok((select count(*) from health_records)=0, 'admin CANNOT read health records');
  perform test.ok((select count(*) from ai_conversations)=0 and (select count(*) from ai_messages)=0, 'admin CANNOT read AI conversations');
  perform test.ok((select count(*) from notifications)=0, 'admin CANNOT read others'' notifications');
  -- Admin has SELECT on profiles but no UPDATE policy: the write must match 0 rows (no escalation, no suspension via API role).
  perform test.ok(test.rows_affected($q$update profiles set role='admin' where email='bob@farm.test'$q$)=0, 'admin cannot edit other profiles via the API role (0 rows)');
  perform test.ok(test.rows_affected($q$update profiles set status='suspended' where email='bob@farm.test'$q$)=0, 'admin status changes must go through the backend service role (0 rows via API role)');
  perform test.ok((select role from profiles where email='bob@farm.test')='farmer', 'Bob is still a farmer afterwards');
end $$;
rollback;

-- ---------- Anonymous ----------
begin;
set local role anon;
do $$
begin
  perform test.raises($q$select * from farms$q$, 'anon cannot read farms', 'permission denied');
  perform test.raises($q$select * from financial_transactions$q$, 'anon cannot read finances', 'permission denied');
  perform test.raises($q$select public.admin_platform_stats()$q$, 'anon cannot call admin functions', 'permission denied');
end $$;
rollback;

-- ---------- Photo storage policies ----------
begin;
set local role authenticated; set local request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000002'; set local request.jwt.claim.role = 'authenticated';
do $$
declare fa uuid; fb uuid;
begin
  select id into fb from farms where name='Bob Farm';
  insert into storage.objects(bucket_id,name) values ('livestock-photos', fb::text || '/pic.jpg');
  perform test.ok(true, 'B can upload a photo into his own farm folder');
  perform test.raises($q$insert into storage.objects(bucket_id,name) select 'livestock-photos', id::text||'/x.jpg' from (select 'aaaaaaaa-1111-1111-1111-111111111111'::uuid as id) t$q$, 'B cannot upload into a folder of a farm he is not a member of');
end $$;
rollback;

select 'ALL RLS TESTS PASSED' as result;
