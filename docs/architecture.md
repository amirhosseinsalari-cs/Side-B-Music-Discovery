# Implementation decisions

## Runtime boundaries

One npm lockfile covers apps/web, apps/api and packages/contracts. The UI uses same-origin requests. The server-rendered route checks Admin and guest status before rendering. API guards independently reload the principal on every private request. Express-session rotates on login and stores expiring sessions in PostgreSQL. Passwords are salted Argon2id. Cookies are HttpOnly and SameSite=Lax. Writes require JSON and a non-simple header, and reject mismatched browser origins. No cross-origin access is enabled. Production stays disabled.

The web process proxies only to the configured API service. Media is local. The fixture adapter uses a reserved HTTPS art namespace. The UI translates approved names into static local SVG sleeves and renders an inline fallback on load failure. No request to the fictional domain occurs. Clock references never become audio URLs. One clock controls pause, resume, switching and the 30 second cap.

## Data and concurrency

Versioned SQL runs under a migration lock. Read [core](../db/migrations/001_core.sql) and [audit](../db/migrations/002_moderation.sql) for full column constraints and indexes. The ER export includes 17 domain tables. The migrations bookkeeping table is internal. Using pg and PGlite instead of Prisma keeps the same SQL and constraints in both paths. Run the PostgreSQL and Redis job before treating native tests as infrastructure proof.

- A root key is unique per owner. A discovery shares its mood's primary key. Profile, candidate display snapshots, the latest six deltas and ordered daily results use JSONB. Only the current returned set can be used with its revision. Stale updates lose a conditional write. Refinement preserves the root and unsubmitted input.
- Activities use a composite mood/owner relationship. No relationship is guessed for unrelated actions. Favorite and collection activity is written only for a new insertion. Collection changes lock the parent. A deferred position constraint allows an atomic reorder with exact membership.
- A mood deletion cascades to the discovery and attached events. Source references become null. Saved tracks, collections, existing daily mixes and explicitly shared independent cards survive a history-only deletion. Deleting the account cascades to all its owned application data and sessions. Audit entries hold the acting admin ID and target collection ID plus a categorical reason, without a private note. SQL rules suppress updates and deletes. This is an application-level protection, with database administrator powers outside that boundary.
- Public reads use explicit fields and no-store headers. Collection access requires an active moderation state, token and active Curator. Disabling Curator mode revokes owned collection tokens within one transaction. Independent cards require their own random token. The card preview holds only a short-lived caption and selection in the owner's session. Private mood fields require separate opt-in and confirmation. Deletion revokes the public URL. Hidden collection contents cannot be fetched by followers or the Admin queue.
- Usage events exclude user identity, requests, responses, tokens used as credentials and URLs. Provider attempts, status, validation and cache lookup outcomes support daily UTC aggregates. Logical cache lookups and provider retries have separate denominators. Costs remain unknown without token data and pricing.

## Limits and handoff

The application is a single-instance local demo. Quotas, mock media state and daily single-flight protection are process-local. A database unique constraint also protects same-day insertion. Redis is for normalized nonpersonal catalog records only. General LLM caching is deferred. Obtain written data handling limits and implement refresh and retention before any real catalog use. The current mock interpreter extracts known cues locally. Unsupported moods are approximate. The ranker uses a strict allowlist of grounded mock explanations. Real model language quality and human relevance remain open.

## Design files

[Use cases](diagrams/use-case.svg) · [Classes](diagrams/classes.svg) · [ER](diagrams/er.svg)

[Interpret](diagrams/interpret.svg) · [Retrieve and rank](diagrams/grounding.svg) · [Refine](diagrams/refine.svg) · [Publish](diagrams/publish.svg) · [Moderate](diagrams/moderate.svg)

Edit the two UML DOT sources and sequences.json. The schema and ER source are generated from migrations. Run the diagrams script after edits. The simple migration runner expects statement delimiters outside strings and function bodies.
