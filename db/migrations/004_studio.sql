create table pressings (
 id uuid primary key default gen_random_uuid(), owner uuid not null references users on delete cascade,
 tracks jsonb not null, start_mood text not null, end_mood text not null,
 note text not null default '', opens date, created timestamptz not null default now()
);
create table open_cards (
 card uuid primary key references cards on delete cascade
);
create table card_suggestions (
 id uuid primary key default gen_random_uuid(), card uuid not null references open_cards on delete cascade,
 author uuid not null references users on delete cascade, track text not null references tracks,
 unique(card,author)
);
