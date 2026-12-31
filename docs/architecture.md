# Implementation decisions

## Runtime boundaries

One npm lockfile covers apps/web, apps/api and packages/contracts. The UI uses same-origin requests. The server-rendered route checks Admin and guest status before rendering. API guards independently reload the principal on every private request. Express-session rotates on login and stores expiring sessions in PostgreSQL. Passwords are salted Argon2id. Cookies are HttpOnly and SameSite=Lax. Writes require JSON and a non-simple header, and reject mismatched browser origins. No cross-origin access is enabled. Production stays disabled.

The web process proxies only to the configured API service. Media is local. The fixture adapter uses a reserved HTTPS art namespace. The UI translates approved names into static local SVG sleeves and renders an inline fallback on load failure. No request to the fictional domain occurs. Clock references never become audio URLs. One clock controls pause, resume, switching and the 30 second cap.

## Data and concurrency

Versioned SQL runs under a migration lock. Read [core](../db/migrations/001_core.sql), [audit](../db/migrations/002_moderation.sql) [Connect](../db/migrations/003_social.sql), [private records](../db/migrations/004_studio.sql) and [community features](../db/migrations/005_community.sql) for column constraints and indexes. The ER export includes 39 domain tables. The migrations bookkeeping table is internal. Using pg and PGlite keeps the same SQL and constraints in both paths. Run the PostgreSQL and Redis job before treating native tests as infrastructure proof.

- [Connect](social.md) uses a separate opt-in profile. Its visibility and image changes commit together. The social_targets view resolves current shares and member picks. Reading reactions and alerts joins against that view, so withdrawal or story expiry hides the corresponding activity. Private favorites use the library path and never create a reaction.
- Chat operations lock the two user rows in ID order. A unique unordered pair records the invitation state. Acceptance, block checks, UTC usage updates, message creation and notifications use database transactions. Per-sender client IDs deduplicate successful retries. A game stores the secret separately and the API redacts it for the other listener until the answer has been recorded. Blocking deletes the pair, conversation, games and events between the two users.

- A root key is unique per owner. A discovery shares its mood's primary key. Profile, candidate display snapshots, the latest six deltas and ordered daily results use JSONB. Only the current returned set can be used with its revision. Stale updates lose a conditional write. Refinement preserves the root and unsubmitted input.
- Activities use a composite mood/owner relationship. No relationship is guessed for unrelated actions. Favorite and collection activity is written only for a new insertion. Collection changes lock the parent. A deferred position constraint allows an atomic reorder with exact membership.
- A mood deletion cascades to the discovery and attached events. Source references become null. Saved tracks, collections, existing daily mixes and explicitly shared independent cards survive a history-only deletion. Deleting the account cascades to all its owned application data and sessions. Audit entries hold the acting admin ID and target collection ID plus a categorical reason, without a private note. SQL rules suppress updates and deletes. This is an application-level protection, with database administrator powers outside that boundary.
- Public reads use explicit fields and no-store headers. Collection access requires an active moderation state, token and active Curator. Disabling Curator mode revokes owned collection tokens within one transaction. Independent cards require their own random token. The card preview holds only a short-lived caption and selection in the owner's session. Private mood fields require separate opt-in and confirmation. Deletion revokes the public URL. Hidden collection contents cannot be fetched by followers or the Admin queue.
- Usage events exclude user identity, requests, responses, tokens used as credentials and URLs. Provider attempts, status, validation and cache lookup outcomes support daily UTC aggregates. Logical cache lookups and provider retries have separate denominators. Costs remain unknown without token data and pricing.

- [Make it yours](make-it-yours.md) builds journeys from the server's fixture catalog. A pressing stores an owned copy of verified track IDs and a mood pair. Capsules hide tracks and notes before their UTC opening date. The separate demo preview checks ownership. Approval for a fifth track replaces the card token in a transaction, resets shared mood fields and clears all suggestions.
- A listening club requires an invitation and an opted-in member. Club writes lock the club row. Leaving deletes contributions, votes and replies through membership constraints. Song battles hide credited names and tallies during voting. Anonymous exchanges omit participant IDs and return the other person's alias only on mutual consent. Chat closure removes duet votes and pending wall suggestions.

## Limits and handoff

The application is a single-instance local demo. Per-minute limits, mock media state and daily single-flight protection are process-local. Daily message and request usage is persistent. A database unique constraint also protects same-day mix insertion. Redis is for normalized nonpersonal catalog records only. General LLM caching is deferred. Obtain written data handling limits and implement refresh and retention before any real catalog use. The current mock interpreter extracts known cues locally. Unsupported moods are approximate. The ranker uses a strict allowlist of grounded mock explanations. Real model language quality and human relevance remain open.

## Design files

[Use cases](diagrams/use-case.svg) · [Classes](diagrams/classes.svg) · [ER](diagrams/er.svg)

[Interpret](diagrams/interpret.svg) · [Retrieve and rank](diagrams/grounding.svg) · [Refine](diagrams/refine.svg) · [Publish](diagrams/publish.svg) · [Moderate](diagrams/moderate.svg)

Edit the two UML DOT sources and sequences.json. The schema and ER source are generated from migrations. Run the diagrams script after edits. The simple migration runner expects statement delimiters outside strings and function bodies.
