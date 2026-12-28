create table social_profiles (
 owner uuid primary key references users on delete cascade,
 alias text not null, bio text not null default '', accent text not null default 'mango',
 genres jsonb not null default '[]', vibe text not null default '', pin text references tracks,
 photo text, listed boolean not null default false, requests boolean not null default true,
 pro boolean not null default false, muted jsonb not null default '[]', quiet boolean not null default false
);
create table social_blocks (
 owner uuid references users on delete cascade, peer uuid references users on delete cascade,
 primary key(owner,peer), check(owner<>peer)
);
create table social_reports (
 id uuid primary key default gen_random_uuid(), reporter uuid not null references users on delete cascade,
 peer uuid not null references users on delete cascade, reason text not null, created timestamptz not null default now(),
 resolved boolean not null default false, check(reporter<>peer)
);
create unique index one_active_report on social_reports(reporter,peer) where not resolved;
create table chat_pairs (
 id uuid primary key default gen_random_uuid(), sender uuid not null references users on delete cascade,
 recipient uuid not null references users on delete cascade, intro text references tracks,
 status text not null default 'pending' check(status in ('pending','accepted','declined')),
 changed timestamptz not null default now(), check(sender<>recipient)
);
create unique index chat_members on chat_pairs(least(sender,recipient),greatest(sender,recipient));
create table chat_messages (
 id uuid primary key default gen_random_uuid(), pair uuid not null references chat_pairs on delete cascade,
 sender uuid not null references users on delete cascade, body text not null, song text references tracks,
 created timestamptz not null default now(), client_id uuid not null, seen boolean not null default false,
 unique(sender,client_id), check(length(body)>0 or song is not null)
);
create index chat_order on chat_messages(pair,created);
create table chat_rounds (
 challenge uuid primary key references chat_messages on delete cascade,
 second_song text not null references tracks, third_song text not null references tracks,
 mood text not null, answer uuid unique references chat_messages on delete cascade,
 check(second_song<>third_song)
);
create table social_usage (
 owner uuid references users on delete cascade, day date not null,
 messages int not null default 0, requests int not null default 0, primary key(owner,day)
);
create table social_posts (
 id uuid primary key default gen_random_uuid(), owner uuid not null references users on delete cascade,
 track text not null references tracks, caption text not null default '',
 kind text not null check(kind in ('pick','story','daily')), created timestamptz not null default now(),
 day date not null default (now() at time zone 'UTC')::date
);
create unique index one_daily_pick on social_posts(owner,day) where kind='daily';
create index social_timeline on social_posts(created desc);
create table social_events (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references users on delete cascade,
 actor uuid not null references users on delete cascade, kind text not null check(kind in ('like','follow','request','accept','message','reply')),
 topic text not null default '', symbol text not null default '', seen boolean not null default false,
 updated timestamptz not null default now(), check(recipient<>actor),
 unique(recipient,actor,kind,topic)
);
create index social_inbox on social_events(recipient,updated desc);
create index social_likes on social_events(topic,kind);
create view social_targets as
 select 'pick:'||s.id as topic,s.owner,t.data->>'title' as label,'/connect?pick='||s.id as href
 from social_posts s join tracks t on t.id=s.track join social_profiles p on p.owner=s.owner and p.listed
 where s.kind<>'story' or s.created>now()-interval '24 hours'
 union all
 select 'pin:'||p.owner||':'||p.pin,p.owner,t.data->>'title','/connect?person='||p.owner
 from social_profiles p join tracks t on t.id=p.pin where p.listed
 union all
 select 'card:'||c.token,c.owner,c.caption,'/m/'||c.token from cards c
 union all
 select 'set:'||c.token,c.owner,c.name,'/c/'||c.token from collections c join users u on u.id=c.owner
 where c.token is not null and c.moderation='active' and u.curator
 union all
 select 'set:'||c.token||':'||ct.track,c.owner,t.data->>'title','/c/'||c.token
 from collections c join users u on u.id=c.owner join collection_tracks ct on ct.collection=c.id join tracks t on t.id=ct.track
 where c.token is not null and c.moderation='active' and u.curator
 union all
 select 'card:'||c.token||':'||ct.track,c.owner,t.data->>'title','/m/'||c.token
 from cards c join card_tracks ct on ct.card=c.id join tracks t on t.id=ct.track;
