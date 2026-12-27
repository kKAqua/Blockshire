-- Run after the migration, against an isolated test database as its owner.
-- All fixtures roll back. Use psql -v ON_ERROR_STOP=1 -f tests/social.sql.
begin;
set local plpgsql.check_asserts = on;

do $permissions$
declare
  role_name text;
  rpc regprocedure := 'public.blockshire_social(text,text,text,jsonb)'::regprocedure;
begin
  assert has_function_privilege('service_role',rpc,'execute');
  assert (select prosecdef and 'search_path=pg_catalog, pg_temp' = any(proconfig)
          from pg_proc where oid = rpc);
  foreach role_name in array array['anon','authenticated','service_role'] loop
    if role_name <> 'service_role' then
      assert not has_function_privilege(role_name,rpc,'execute');
    end if;
    assert not has_schema_privilege(role_name,'blockshire_social_v5','usage');
    assert not exists (select 1 from pg_class
      where relnamespace = 'blockshire_social_v5'::regnamespace and relkind = 'r'
        and (not relrowsecurity or has_table_privilege(role_name,oid,'select,insert,update,delete')));
  end loop;
end;
$permissions$;

create function pg_temp.expect_error(s text, a text, op text, args jsonb, wanted text)
returns void language plpgsql as $expect$
begin
  begin
    perform public.blockshire_social(s, a, op, args);
  exception when raise_exception then
    if sqlerrm = wanted then return; end if;
    raise;
  end;
  raise exception '% should have failed with %', op, wanted;
end;
$expect$;

-- Challenge replay, wallet and deployment isolation, per-device sign-out.
do $auth$
declare
  s text := '84532:0x'||repeat('1',40);
  alt text := '84532:0x'||repeat('2',40);
  a text := '0x'||repeat('a',40);
  b text := '0x'||repeat('b',40);
  req jsonb := jsonb_build_object('nonce',repeat('1',32),'message','Sign in to BlockShire');
  h1 jsonb := jsonb_build_object('hash',repeat('1',64));
  h2 jsonb := jsonb_build_object('hash',repeat('2',64));
begin
  perform pg_temp.expect_error('8453:0x'||repeat('1',40),a,'refresh','{}','invalid');
  perform pg_temp.expect_error(s,'0x'||repeat('0',40),'refresh','{}','invalid');
  perform pg_temp.expect_error(s,a,'challenge','{}','invalid');
  perform pg_temp.expect_error(s,a,'unknown','{}','invalid');
  perform public.blockshire_social(s,a,'challenge',req);
  perform pg_temp.expect_error(s,b,'consume',req,'unauthorized');
  perform pg_temp.expect_error(alt,a,'consume',req,'unauthorized');
  assert public.blockshire_social(s,a,'consume',req)->>'message' = 'Sign in to BlockShire';
  perform pg_temp.expect_error(s,a,'consume',req,'unauthorized');
  for i in 2..12 loop
    perform public.blockshire_social(s,a,'challenge',req || jsonb_build_object('nonce',lpad(i::text,32,'0')));
  end loop;
  perform pg_temp.expect_error(s,a,'challenge',req,'rate_limited');
  perform public.blockshire_social(s,b,'challenge',req);
  update blockshire_social_v5.challenges set expires = clock_timestamp() - interval '1 second' where actor = b;
  perform pg_temp.expect_error(s,b,'consume',req,'unauthorized');
  perform public.blockshire_social(s,a,'issue',h1);
  perform public.blockshire_social(s,a,'issue',h2);
  perform pg_temp.expect_error(s,a,'issue',h2,'conflict');
  assert public.blockshire_social(s,a,'check',h1) = '{"ok":true}'::jsonb;
  perform pg_temp.expect_error(s,b,'check',h1,'unauthorized');
  perform pg_temp.expect_error(alt,a,'check',h1,'unauthorized');
  perform public.blockshire_social(s,a,'logout',h1);
  perform pg_temp.expect_error(s,a,'check',h1,'unauthorized');
  assert public.blockshire_social(s,a,'check',h2) = '{"ok":true}'::jsonb;
  update blockshire_social_v5.sessions set expires = clock_timestamp() - interval '1 second' where actor = a;
  perform pg_temp.expect_error(s,a,'check',h2,'unauthorized');
  perform public.blockshire_social(s,b,'issue',h1);
  assert not exists (select 1 from blockshire_social_v5.sessions where actor = a);
  assert not exists (select 1 from blockshire_social_v5.challenges where actor = b);
end;
$auth$;

-- Invoke the production RPC under its intended caller role. Reads of private
-- tables would fail under this role without the restricted definer function.
set local role service_role;
do $social$
declare
  s text := '84532:0x'||repeat('1',40);
  alt text := '84532:0x'||repeat('2',40);
  a text := '0x'||repeat('a',40);
  b text := '0x'||repeat('b',40);
  admin text := '0x'||repeat('c',40);
  contact jsonb := jsonb_build_object('address',b,'name','Elowen','hero',1,'characterId','7');
  inbox jsonb := '{"folder":"inbox","limit":2,"before":null}';
  sent jsonb := '{"folder":"sent","limit":2}';
  letter jsonb := jsonb_build_object('to',b,'official',false,'requestId','10000000-0000-4000-8000-000000000001',
                                     'subject','Hello','body','Come to the plaza.');
  second_letter jsonb := letter || '{"requestId":"10000000-0000-4000-8000-000000000002","subject":"Hello again"}';
  first_id jsonb;
  second_id jsonb;
  newest jsonb;
  page1 jsonb;
  page2 jsonb;
begin
  assert public.blockshire_social(s,a,'refresh','{}') = '{"cooldown":30,"unread":0,"friends":[]}'::jsonb;
  perform pg_temp.expect_error(s,a,'addFriend',jsonb_build_object('address',a),'invalid');
  perform pg_temp.expect_error(s,a,'addFriend',contact || '{"hero":13}','invalid');
  perform pg_temp.expect_error(s,a,'addFriend',contact || '{"name":"<img>"}','invalid');
  assert public.blockshire_social(s,a,'addFriend',contact)->'friends' = jsonb_build_array(contact);
  perform public.blockshire_social(s,a,'addFriend',contact);
  assert public.blockshire_social(s,a,'refresh','{}')->'friends' = jsonb_build_array(contact);
  assert public.blockshire_social(alt,a,'refresh','{}')->'friends' = '[]'::jsonb;
  assert public.blockshire_social(s,b,'refresh','{}')->'friends' = '[]'::jsonb;
  perform public.blockshire_social(s,a,'removeFriend',contact);
  assert public.blockshire_social(s,a,'refresh','{}')->'friends' = '[]'::jsonb;

  perform pg_temp.expect_error(s,a,'setCooldown','{"seconds":0,"official":false}','unauthorized');
  perform pg_temp.expect_error(s,admin,'setCooldown','{"seconds":86401,"official":true}','invalid');
  perform pg_temp.expect_error(s,b,'send',letter,'invalid');
  perform pg_temp.expect_error(s,a,'send',letter || '{"requestId":"xyz"}','invalid');
  perform pg_temp.expect_error(s,a,'send',letter || jsonb_build_object('subject',repeat('树',33)),'invalid');
  perform pg_temp.expect_error(s,a,'send',letter || jsonb_build_object('body',repeat('x',513)),'invalid');
  perform pg_temp.expect_error(s,a,'send',letter || '{"subject":"  "}','invalid');
  first_id := public.blockshire_social(s,a,'send',letter);
  assert jsonb_typeof(first_id->'id') = 'string';
  assert public.blockshire_social(s,a,'send',letter) = first_id;
  perform pg_temp.expect_error(s,a,'send',letter || '{"subject":"other"}','conflict');
  perform pg_temp.expect_error(s,a,'send',second_letter,'cooldown');
  assert public.blockshire_social(s,b,'refresh','{}')->>'unread' = '1';
  assert public.blockshire_social(alt,b,'refresh','{}')->>'unread' = '0';
  assert public.blockshire_social(s,admin,'page',inbox)->'items' = '[]'::jsonb;
  assert public.blockshire_social(s,b,'page',sent)->'items' = '[]'::jsonb;
  assert public.blockshire_social(s,a,'page',sent)#>>'{items,0,read}' = 'true';
  assert public.blockshire_social(s,b,'page',inbox)#>>'{items,0,read}' = 'false';
  perform pg_temp.expect_error(s,a,'markRead',first_id,'invalid');
  perform pg_temp.expect_error(s,admin,'markAll',first_id,'invalid');
  perform pg_temp.expect_error(alt,b,'markRead',first_id,'invalid');
  perform pg_temp.expect_error(s,b,'markRead','{"id":"9223372036854775808"}','invalid');
  perform pg_temp.expect_error(s,b,'page','{"folder":"all"}','invalid');
  perform pg_temp.expect_error(s,b,'page',inbox || '{"limit":100}','invalid');
  perform public.blockshire_social(s,admin,'setCooldown','{"seconds":0,"official":true}');
  assert public.blockshire_social(s,a,'refresh','{}')->>'cooldown' = '0';
  assert public.blockshire_social(alt,a,'refresh','{}')->>'cooldown' = '30';
  second_id := public.blockshire_social(s,a,'send',second_letter);
  -- A separate sender may reuse the same request ID. Official status is
  -- recorded at delivery and is never inferred from a subject or a label.
  newest := public.blockshire_social(s,admin,'send',letter || '{"official":true}');
  page1 := public.blockshire_social(s,b,'page',inbox);
  assert page1->>'unread' = '3' and page1->>'total' = '3';
  assert jsonb_array_length(page1->'items') = 2 and page1->>'next' = second_id->>'id';
  assert page1#>>'{items,0,id}' = newest->>'id' and page1#>>'{items,0,official}' = 'true';
  assert page1#>>'{items,0,from}' = admin and page1#>>'{items,0,to}' = b;
  assert page1#>>'{items,1,official}' = 'false';
  assert jsonb_typeof(page1#>'{items,1,sentAt}') = 'number';
  page2 := public.blockshire_social(s,b,'page',inbox || jsonb_build_object('before', page1->>'next'));
  assert page2->'next' = 'null'::jsonb and jsonb_array_length(page2->'items') = 1;
  assert page2#>>'{items,0,id}' = first_id->>'id';
  assert public.blockshire_social(s,b,'markRead',second_id)->>'unread' = '2';
  assert public.blockshire_social(s,b,'markRead',second_id)->>'unread' = '2';
  assert public.blockshire_social(s,b,'markAll',second_id)->>'unread' = '1';
  assert public.blockshire_social(s,b,'page',inbox)#>>'{items,0,read}' = 'false';
  assert public.blockshire_social(s,b,'markAll',newest)->>'unread' = '0';
  assert public.blockshire_social(s,b,'refresh','{}')->>'unread' = '0';
end;
$social$;
reset role;
rollback;
