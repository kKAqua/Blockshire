-- Only the Edge Function may supply scope, authenticated actor and official flag.
-- Apply as the database owner. The API roles have no direct table access.
begin;
create schema blockshire_social_v5;
revoke all on schema blockshire_social_v5 from public, anon, authenticated, service_role;

create table blockshire_social_v5.windows (
  scope text not null, actor text not null, expires timestamptz not null,
  hits integer not null check (hits between 1 and 12),
  primary key (scope, actor)
);
create index windows_expiry on blockshire_social_v5.windows (expires);
create table blockshire_social_v5.challenges (
  scope text not null, actor text not null, nonce text not null,
  message text not null, expires timestamptz not null,
  primary key (scope, actor, nonce)
);
create index challenges_expiry on blockshire_social_v5.challenges (expires);
create table blockshire_social_v5.sessions (
  scope text not null, actor text not null, digest text not null,
  expires timestamptz not null,
  primary key (scope, actor, digest)
);
create index sessions_expiry on blockshire_social_v5.sessions (expires);

create table blockshire_social_v5.settings (
  scope text primary key, cooldown integer not null check (cooldown between 0 and 86400)
);
create table blockshire_social_v5.contacts (
  scope text not null, actor text not null, address text not null,
  name text not null, hero integer, character_id text,
  created timestamptz not null default clock_timestamp(),
  check (actor <> address), primary key (scope, actor, address)
);
create table blockshire_social_v5.letters (
  id bigint generated always as identity primary key,
  scope text not null, sender text not null, recipient text not null,
  request_id uuid not null, official boolean not null,
  subject text not null check (octet_length(subject) between 1 and 96),
  body text not null check (octet_length(body) between 1 and 512),
  sent_at timestamptz not null default clock_timestamp(),
  opened_at timestamptz,
  check (sender <> recipient), unique (scope, sender, request_id)
);
create index inbox on blockshire_social_v5.letters (scope, recipient, id desc);
create index outbox on blockshire_social_v5.letters (scope, sender, id desc);
create index unread on blockshire_social_v5.letters (scope, recipient, id) where opened_at is null;

alter table blockshire_social_v5.windows enable row level security;
alter table blockshire_social_v5.challenges enable row level security;
alter table blockshire_social_v5.sessions enable row level security;
alter table blockshire_social_v5.settings enable row level security;
alter table blockshire_social_v5.contacts enable row level security;
alter table blockshire_social_v5.letters enable row level security;
revoke all on all tables in schema blockshire_social_v5 from public, anon, authenticated, service_role;
revoke all on all sequences in schema blockshire_social_v5 from public, anon, authenticated, service_role;

create function public.blockshire_social(p_scope text, p_actor text, p_action text, p_data jsonb)
returns jsonb
language plpgsql volatile security definer
set search_path = pg_catalog, pg_temp
as $rpc$
declare
  zero_address constant text := '0x' || repeat('0',40);
  wallet_key bigint;
  peer_key bigint;
  peer text;
  stamp timestamptz;
  challenge_text text;
  old_letter blockshire_social_v5.letters%rowtype;
  msg_id bigint;
  ticket uuid;
  interval_seconds integer;
  last_delivery timestamptz;
  outgoing boolean;
  page_size integer;
  items jsonb;
  total bigint;
  cursor_id text;
  unread_count bigint;
begin
  if coalesce(p_scope, '') !~ '^84532:0x[0-9a-f]{40}$' or p_scope = '84532:' || zero_address
     or coalesce(p_actor, '') !~ '^0x[0-9a-f]{40}$' or p_actor = zero_address
     or jsonb_typeof(p_data) is distinct from 'object' then
    raise exception 'invalid';
  end if;

  -- Lock both mailbox owners in a fixed order. An incoming letter cannot
  -- acquire a smaller ID while markAll or another delivery is in progress.
  wallet_key := hashtextextended(p_scope || ':' || p_actor, 0);
  if p_action in ('addFriend','removeFriend','send') then
    peer := case when p_action = 'send' then p_data->>'to' else p_data->>'address' end;
    if coalesce(peer, '') !~ '^0x[0-9a-f]{40}$' or peer in (p_actor, zero_address) then
      raise exception 'invalid';
    end if;
  end if;
  if p_action = 'send' then
    peer_key := hashtextextended(p_scope || ':' || peer, 0);
    perform pg_advisory_xact_lock(least(wallet_key, peer_key));
    perform pg_advisory_xact_lock(greatest(wallet_key, peer_key));
  elsif p_action in ('addFriend','removeFriend','markRead','markAll','challenge','consume','issue','logout') then
    perform pg_advisory_xact_lock(wallet_key);
  end if;
  stamp := clock_timestamp();

  if p_action in ('challenge','consume','issue','check','logout') then
    -- Indexed opportunistic expiry, independent of cron or extensions.
    if pg_try_advisory_xact_lock(84532, 5) then
      delete from blockshire_social_v5.windows where expires <= stamp;
      delete from blockshire_social_v5.challenges where expires <= stamp;
      delete from blockshire_social_v5.sessions where expires <= stamp;
    end if;
    if p_action in ('challenge','consume') then
      if coalesce(p_data->>'nonce','') !~ '^[0-9a-f]{32}$' then raise exception 'invalid'; end if;
      if p_action = 'challenge' then
        if jsonb_typeof(p_data->'message') is distinct from 'string'
           or octet_length(p_data->>'message') not between 1 and 4096 then raise exception 'invalid'; end if;
        -- Attempts continue to count even if the nonce is consumed immediately.
        insert into blockshire_social_v5.windows as w (scope, actor, expires, hits)
          values (p_scope, p_actor, stamp + interval '5 minutes', 1)
        on conflict (scope, actor) do update
          set hits = case when w.expires <= stamp then 1 else w.hits + 1 end,
              expires = case when w.expires <= stamp then excluded.expires else w.expires end
          where w.hits < 12 or w.expires <= stamp;
        if not found then raise exception 'rate_limited'; end if;
        insert into blockshire_social_v5.challenges (scope, actor, nonce, message, expires)
          values (p_scope, p_actor, p_data->>'nonce', p_data->>'message', stamp + interval '5 minutes')
          on conflict do nothing;
        if not found then raise exception 'conflict'; end if;
        return jsonb_build_object('ok',true);
      end if;
      delete from blockshire_social_v5.challenges
        where scope = p_scope and actor = p_actor and nonce = p_data->>'nonce' and expires > stamp
        returning message into challenge_text;
      if not found then raise exception 'unauthorized'; end if;
      return jsonb_build_object('message',challenge_text);
    end if;
    if coalesce(p_data->>'hash','') !~ '^[0-9a-f]{64}$' then raise exception 'unauthorized'; end if;
    if p_action = 'issue' then
      insert into blockshire_social_v5.sessions (scope, actor, digest, expires)
        values (p_scope, p_actor, p_data->>'hash', stamp + interval '24 hours') on conflict do nothing;
      if not found then raise exception 'conflict'; end if;
    elsif p_action = 'logout' then
      delete from blockshire_social_v5.sessions
        where scope = p_scope and actor = p_actor and digest = p_data->>'hash';
    elsif not exists (select 1 from blockshire_social_v5.sessions
      where scope = p_scope and actor = p_actor and digest = p_data->>'hash' and expires > stamp) then
      raise exception 'unauthorized';
    end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_action = 'setCooldown' then
    if p_data->'official' is distinct from 'true'::jsonb then raise exception 'unauthorized'; end if;
    if jsonb_typeof(p_data->'seconds') is distinct from 'number'
       or (p_data->>'seconds') !~ '^[0-9]{1,5}$' then raise exception 'invalid'; end if;
    interval_seconds := (p_data->>'seconds')::integer;
    if interval_seconds > 86400 then raise exception 'invalid'; end if;
    insert into blockshire_social_v5.settings (scope, cooldown) values (p_scope, interval_seconds)
      on conflict (scope) do update set cooldown = excluded.cooldown;
    return jsonb_build_object('cooldown',interval_seconds);
  end if;
  select coalesce((select cooldown from blockshire_social_v5.settings where scope = p_scope),30)
    into interval_seconds;

  if p_action = 'send' then
    if jsonb_typeof(p_data->'subject') is distinct from 'string'
       or jsonb_typeof(p_data->'body') is distinct from 'string'
       or jsonb_typeof(p_data->'official') is distinct from 'boolean'
       or octet_length(p_data->>'subject') not between 1 and 96
       or octet_length(p_data->>'body') not between 1 and 512
       or p_data->>'subject' !~ '[^[:space:]]' or p_data->>'body' !~ '[^[:space:]]'
       or coalesce(p_data->>'requestId','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       then raise exception 'invalid'; end if;
    ticket := (p_data->>'requestId')::uuid;
    select * into old_letter from blockshire_social_v5.letters
      where scope = p_scope and sender = p_actor and request_id = ticket;
    if found then
      if old_letter.recipient <> peer or old_letter.subject <> p_data->>'subject'
         or old_letter.body <> p_data->>'body' then raise exception 'conflict'; end if;
      return jsonb_build_object('id',old_letter.id::text);
    end if;
    if not (p_data->>'official')::boolean and interval_seconds > 0 then
      select sent_at into last_delivery from blockshire_social_v5.letters
        where scope = p_scope and sender = p_actor order by id desc limit 1;
      if last_delivery + make_interval(secs => interval_seconds) > stamp then raise exception 'cooldown'; end if;
    end if;
    insert into blockshire_social_v5.letters (scope, sender, recipient, request_id, official, subject, body)
      values (p_scope, p_actor, peer, ticket, (p_data->>'official')::boolean, p_data->>'subject', p_data->>'body')
      returning id into msg_id;
    return jsonb_build_object('id',msg_id::text);
  end if;

  if p_action = 'addFriend' then
    if coalesce(p_data->>'name','') !~ '^[a-zA-Z0-9]{0,10}$'
       or (p_data->>'characterId') !~ '^[0-9]{1,78}$'
       or (p_data->>'hero') !~ '^([0-9]|1[0-2])$' then raise exception 'invalid'; end if;
    insert into blockshire_social_v5.contacts (scope, actor, address, name, hero, character_id)
      values (p_scope, p_actor, peer, coalesce(p_data->>'name',''), (p_data->>'hero')::integer, p_data->>'characterId')
      on conflict (scope, actor, address) do update
        set name = excluded.name, hero = excluded.hero, character_id = excluded.character_id;
  elsif p_action = 'removeFriend' then
    delete from blockshire_social_v5.contacts where scope = p_scope and actor = p_actor and address = peer;
  end if;

  if p_action in ('markRead','markAll','page') then
    cursor_id := case when p_action = 'page' then p_data->>'before' else p_data->>'id' end;
    if cursor_id is not null then
      if cursor_id !~ '^[1-9][0-9]{0,18}$' then raise exception 'invalid'; end if;
      if cursor_id::numeric > 9223372036854775807 then raise exception 'invalid'; end if;
      msg_id := cursor_id::bigint;
    end if;
    if p_action <> 'page' then
      -- The anchor itself must be a delivered letter in this inbox.
      if not exists (select 1 from blockshire_social_v5.letters
                     where scope = p_scope and recipient = p_actor and id = msg_id) then
        raise exception 'invalid';
      end if;
      update blockshire_social_v5.letters set opened_at = stamp
        where scope = p_scope and recipient = p_actor and opened_at is null
          and (id = msg_id or (p_action = 'markAll' and id < msg_id));
    end if;
  end if;

  if p_action = 'page' then
    if coalesce(p_data->>'folder','') not in ('inbox','sent')
       or coalesce(p_data->>'limit','5') !~ '^([1-9]|[1-4][0-9]|50)$' then raise exception 'invalid'; end if;
    outgoing := p_data->>'folder' = 'sent';
    page_size := coalesce(p_data->>'limit','5')::integer;
    -- One snapshot covers the counters, records and keyset cursor. Never
    -- disclose the recipient's read state in the sender's copy.
    with batch as (
      select id, sender, recipient, subject, body, official, sent_at, opened_at
      from blockshire_social_v5.letters
      where scope = p_scope and ((outgoing and sender = p_actor) or (not outgoing and recipient = p_actor))
        and (msg_id is null or id < msg_id)
      order by id desc limit page_size + 1
    ), visible as (
      select * from batch order by id desc limit page_size
    )
    select coalesce(jsonb_agg(jsonb_build_object(
             'id',id::text,'from',sender,'to',recipient,'subject',subject,'body',body,
             'official',official,'sentAt',floor(extract(epoch from sent_at))::bigint,
             'read',outgoing or opened_at is not null) order by id desc),'[]'::jsonb),
           case when (select count(*) from batch) > page_size then min(id)::text end,
           (select count(*) from blockshire_social_v5.letters where scope = p_scope
             and ((outgoing and sender = p_actor) or (not outgoing and recipient = p_actor))),
           (select count(*) from blockshire_social_v5.letters where scope = p_scope
             and recipient = p_actor and opened_at is null)
      into items, cursor_id, total, unread_count from visible;
    return jsonb_build_object('items',items,'next',cursor_id,'total',total,'unread',unread_count);
  end if;

  select count(*) into unread_count from blockshire_social_v5.letters
    where scope = p_scope and recipient = p_actor and opened_at is null;
  if p_action in ('markRead','markAll') then return jsonb_build_object('unread',unread_count); end if;
  if p_action in ('refresh','addFriend','removeFriend') then
    select coalesce(jsonb_agg(jsonb_build_object('address',address,'name',name,
        'hero',hero,'characterId',character_id) order by created desc, address),'[]'::jsonb)
      into items from blockshire_social_v5.contacts where scope = p_scope and actor = p_actor;
    return jsonb_build_object('friends',items,'unread',unread_count,'cooldown',interval_seconds);
  end if;
  raise exception 'invalid';
end;
$rpc$;

revoke all on function public.blockshire_social(text,text,text,jsonb) from public, anon, authenticated;
grant usage on schema public to service_role;
grant execute on function public.blockshire_social(text,text,text,jsonb) to service_role;
commit;
