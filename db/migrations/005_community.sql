alter table chat_rounds add column reveal boolean not null default true;
create table circles (
 id uuid primary key default gen_random_uuid(), host uuid not null references users on delete cascade,
 title text not null, mode text not null check(mode in ('room','relay','battle')),
 invite text unique not null, closed boolean not null default false, created timestamptz not null default now()
);
create table circle_members (
 circle uuid references circles on delete cascade, person uuid references users on delete cascade,
 primary key(circle,person)
);
create table circle_entries (
 id uuid primary key default gen_random_uuid(), circle uuid not null, person uuid not null,
 foreign key(circle,person) references circle_members on delete cascade,
 track text not null references tracks, note text not null, credit boolean not null, created timestamptz not null default now(),
 unique(circle,track), unique(circle,id)
);
create table circle_votes (
 circle uuid, person uuid, entry uuid not null,
 foreign key(circle,person) references circle_members on delete cascade,
 foreign key(circle,entry) references circle_entries(circle,id) on delete cascade,
 primary key(circle,person)
);
create table secrets (
 id uuid primary key default gen_random_uuid(), author uuid not null references users on delete cascade,
 mood text not null, reply uuid references users on delete cascade, track text references tracks,
 thanks boolean not null default false, reveal_a boolean not null default false,reveal_b boolean not null default false,
 created timestamptz not null default now(), check(author<>reply)
);
create table secret_blocks (
 owner uuid references users on delete cascade, peer uuid references users on delete cascade, primary key(owner,peer)
);
create table vinyl_posts (
 post uuid primary key references social_posts on delete cascade, tracks jsonb not null, region text not null
);
create table duet_votes (
 pair uuid references chat_pairs on delete cascade, person uuid references users on delete cascade,
 track text references tracks, vote smallint not null check(vote in (1,-1)), primary key(pair,person,track)
);
create table circle_replies (
 id uuid primary key default gen_random_uuid(), circle uuid not null, person uuid not null,
 entry uuid not null, body text not null, created timestamptz not null default now(),
 foreign key(circle,person) references circle_members on delete cascade,
 foreign key(circle,entry) references circle_entries(circle,id) on delete cascade
);
create table wall_suggestions (
 id uuid primary key default gen_random_uuid(), post uuid not null references vinyl_posts on delete cascade,
 pair uuid not null references chat_pairs on delete cascade, track text not null references tracks,
 unique(post,pair)
);
