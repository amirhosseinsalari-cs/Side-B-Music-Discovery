create table users (
 id uuid primary key default gen_random_uuid(),
 email text not null unique check (email = lower(trim(email))),
 password text not null, name text not null default 'Listener',
 curator boolean not null default false, admin boolean not null default false
);
create table auth_sessions (
 sid text primary key, owner uuid not null references users on delete cascade,
 data jsonb not null, expires timestamptz not null
);
create index session_owner on auth_sessions(owner);
create index session_expiry on auth_sessions(expires);
create table tracks (
 id text primary key, provider text not null, external_id text not null,
 data jsonb not null, unique(provider,external_id),
 check (id=provider||':'||external_id)
);
create table moods (
 id uuid primary key, owner uuid not null references users on delete cascade,
 request_key uuid not null, input jsonb not null, original jsonb not null,
 created timestamptz not null default now(), unique(owner,request_key), unique(owner,id)
);
create index mood_timeline on moods(owner,created desc);
create table discoveries (
 id uuid primary key references moods on delete cascade,
 revision int not null default 0 check(revision>=0), turns jsonb not null default '[]',
 result jsonb not null, check(jsonb_array_length(turns)<=6)
);
create table activities (
 id uuid primary key default gen_random_uuid(),
 owner uuid not null references users on delete cascade, mood uuid,
 track text not null references tracks, kind text not null check(kind in ('save','add','preview')),
 created timestamptz not null default now(),
 foreign key(owner,mood) references moods(owner,id) on delete cascade
);
create index activity_history on activities(owner,mood);
create table favorites (
 owner uuid references users on delete cascade, track text references tracks,
 created timestamptz not null default now(), primary key(owner,track)
);
create table mixes (
 id uuid primary key default gen_random_uuid(), owner uuid not null references users on delete cascade,
 day date not null, result jsonb not null, unique(owner,day), unique(owner,id)
);
create table feedback (
 owner uuid not null references users on delete cascade,
 track text references tracks, mix uuid, vote smallint not null check(vote in (-1,1)),
 foreign key(owner,mix) references mixes(owner,id) on delete cascade,
 unique(owner,track), unique(owner,mix), check ((track is null) <> (mix is null))
);
create table collections (
 id uuid primary key default gen_random_uuid(), owner uuid not null references users on delete cascade,
 name text not null, description text not null default '', tags jsonb not null, source uuid,
 suggestion jsonb, provenance jsonb not null default '{}',
 token text unique, moderation text not null default 'active' check(moderation in ('active','hidden','deleted')),
 check(token is null or moderation='active'), foreign key(owner,source) references moods(owner,id) on delete set null (source)
);
create index owner_collections on collections(owner);
create table collection_tracks (
 collection uuid references collections on delete cascade, track text references tracks,
 position int not null check(position>=0),
 primary key(collection,track), unique(collection,position) deferrable initially deferred
);
create table follows (
 owner uuid references users on delete cascade, collection uuid references collections on delete cascade,
 primary key(owner,collection)
);
create table reports (
 id uuid primary key default gen_random_uuid(), reporter uuid not null references users on delete cascade,
 collection uuid not null references collections on delete cascade,
 reason text not null, note text not null, status text not null default 'open' check(status in ('open','dismissed','resolved')),
 created timestamptz not null default now(), unique(reporter,collection)
);
create index report_queue on reports(status,created);
create table cards (
 id uuid primary key default gen_random_uuid(), owner uuid not null references users on delete cascade,
 token text unique not null, caption text not null, provenance text not null, shared jsonb not null
);
create table card_tracks (
 card uuid references cards on delete cascade, track text references tracks,
 position int not null check(position between 0 and 4), primary key(card,track), unique(card,position)
);
create table usage_log (
 id bigint generated always as identity primary key, service text not null, operation text not null,
 version text, created timestamptz not null default now(), duration int not null,
 outcome text not null, status int, cache text, tokens int, validation boolean, fallback boolean not null
);
create index usage_by_service on usage_log(service,created);
