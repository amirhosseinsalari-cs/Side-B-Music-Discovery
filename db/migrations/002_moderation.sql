create table moderation_events (
 id bigint generated always as identity primary key,
 actor uuid not null, target uuid not null, action text not null check(action in ('hide','dismiss','delete')),
 reason text not null, created timestamptz not null default now()
);
create rule immutable_update as on update to moderation_events do instead nothing;
create rule immutable_delete as on delete to moderation_events do instead nothing;
