# Project 07 • Functional requirements
Source register from the team's 13 November backlog and 24 December engineering brief. Numbers refer to PB IDs. A Listener can create cards regardless of Curator mode. All public data is opt-in. See [progress](progress.md) for individual evidence and dependencies.

|Demo step and goal|PB range|Implementation in apps/api plus web|Proof in tests|
|---|---|---|---|
|1 Sign in and UC1 describe text, tags or emoji|001–003,007–010,058–062|app, ai, contracts|journeys 1,6 and evaluation|
|2 UC2 retrieve, verify, explain and vote|011–023|catalog, discovery|journeys 1,6 and ranking|
|3 UC3 refine cumulatively|024–029|discovery, ai|journey 2|
|4 UC4 audition and save|030–032|player, app|journey 1 and clock|
|5 UC5 organize a private set|034–038|collections|journey 3|
|6 UC6 inspect personal timeline|039–043|app|journey 5|
|7 Extra create and read a Mood Card|082–083|sharing|cards|
|8 UC7 publish, follow and revoke|004,046–050|collections, sharing|journey 3|
|9 UC8 report, decide and monitor|051–054,063|sharing, metrics|journeys 4,5|
|10 Daily home feed and degraded mode|056–057,010,022|discovery, ai|mix and journey 6|

## Acceptance checklist

### PB-001 · Register an account

Must, 3 points. Prerequisites –.

Validate email, reject a duplicate clearly, require at least 8 password characters, store only a salted Argon2id hash and create a Listener by default.

### PB-002 · Log in and log out

Must, 3 points. Prerequisites 001.

Issue an expiring session, return the same generic failure for wrong email or password, throttle repeated failures and invalidate the session on logout.

### PB-003 · Role-based access control

Must, 5 points. Prerequisites 002.

Check roles and ownership on the server for every resource. Deny non-admin users on both Admin routes and APIs with 403. Test each boundary, including cross-account access.

### PB-004 · Enable Curator mode

Must, 2 points. Prerequisites 003.

Let a Listener toggle Curator mode in the profile without approval. Prompt when publishing is blocked. Turning it off immediately unpublishes all owned public collections. Seed all three roles.

### PB-005 · Delete account and personal data

Should, 3 points. Prerequisites 002.

Require confirmation. Permanently delete private data, history, favorites and private collections. Remove or unpublish public collections, revoke all owned links and invalidate sessions.

### PB-006 · Edit profile

Could, 2 points. Prerequisites 002.

Validate display name and password changes. Require the current password first.

### PB-007 · Mood input with text, tags and emoji

Must, 5 points. Prerequisites 002.

Accept text, combined predefined tags and emoji in any nonempty combination. Emoji alone works. Trim whitespace, cap text at 300 characters by default and show progress. Offer calm, nostalgic, energetic, sad and focused tags.

### PB-008 · Validate all LLM output

Must, 5 points. Prerequisites –.

Parse every model result against its task schema, check types, IDs, numeric ranges and lengths, drop unknown fields and sanitize text. Retry invalid output once, then use that task's fallback. The model cannot write to storage.

### PB-009 · LLM mood interpreter

Must, 8 points. Prerequisites 007, 058, 060, 008.

Request JSON from sanitized input. Validate the profile, show it with an AI label and automatically pass it to catalog search.

### PB-010 · Rule-based fallback and degraded-mode notice

Must, 5 points. Prerequisites 009.

On timeout, failure or repeated bad output, use keyword and emoji rules. Display a simplified-matching notice whenever any AI fallback is active. Keep previews, favorites, collections and history usable. Test outages.

### PB-011 · Select the music provider

Must, 3 points. Prerequisites –.

Complete the comparison, real-key metadata test including a preview URL, decision and limitations in section 03 before relying on live behavior.

### PB-012 · Backend search gateway

Must, 5 points. Prerequisites 011.

Wrap search and track details behind server endpoints and a single internal Track type. Keep both services' credentials server-side and document them in .env.example.

### PB-013 · Validate and normalize catalog data

Must, 3 points. Prerequisites 012.

Require a provider ID, title, artist and valid artwork URL. Discard invalid tracks and validate optional metadata. Normalize absent or unusable preview links to null.

### PB-014 · Redis caching of catalog calls

Must, 3 points. Prerequisites 012.

Cache normalized search and track-detail responses in Redis with a configurable permitted TTL. Equivalent requests share a key. Assert a hit makes zero upstream calls.

### PB-015 · Rate-limit and outage handling

Must, 5 points. Prerequisites 012, 014.

Throttle outbound calls to provider limits. Apply timeouts, respect Retry-After and back off exponentially. On persistent failure use valid permitted cache or a visible retry. Test 429, empty and timeout separately.

### PB-016 · Mock music API for tests

Must, 3 points. Prerequisites 011.

Provide deterministic fixtures or a mock server for search, details, errors, 429 and empty data. Select the adapter by configuration. CI uses mock services only.

### PB-017 · Search the catalog from a mood profile

Must, 5 points. Prerequisites 009, 012, 013.

Derive paged or varied queries from profile keywords, tags and genres through the gateway. Aim for 30–50 distinct candidates, at least 20 where available. Never pad a small pool.

### PB-018 · Verify every track

Must, 5 points. Prerequisites 017.

Accept only catalog results from the current candidate set. Discard unknown model IDs. Test that an invented ID, title or artist never reaches a displayed track.

### PB-019 · Recommendation list with cover-art grid

Must, 5 points. Prerequisites 017.

Display cover grid, title, artist, preview, favorite, feedback, add-to-collection and a reason per track. Show a placeholder if artwork fails. Wire controls as their stories land.

### PB-020 · LLM ranking with explanations

Must, 8 points. Prerequisites 018, 058, 008.

Make one batch ranking request per attempt using the profile and allowed verified metadata. Validate unique IDs, bounded relevance scores and brief reasons. Show the top 10 by default, fewer if necessary. Label AI interpretations and reasons.

### PB-021 · Feedback that re-ranks recommendations

Must, 5 points. Prerequisites 020, 019.

Store thumbs up/down per user for tracks and daily mixes. Apply positive or negative influence to the track, artist and related tags in future ranking and fallback. Pass only anonymous allowed feedback signals. Show aggregate counts and test changed order.

### PB-022 · Ranking and explanation fallback

Must, 3 points. Prerequisites 020.

If ranking fails, score verified tracks by tag and energy fit plus feedback. If reasons fail, use short metadata-backed explanations. Show the fallback notice.

### PB-023 · Result quality filters

Should, 2 points. Prerequisites 017.

Deduplicate by provider identity and normalized title plus artist. Broaden a short query once by default, respecting explicit filters. Show a useful empty state if nothing qualifies.

### PB-024 · Refinement chat input

Must, 5 points. Prerequisites 020, 009.

Provide bounded follow-up text below results. Validate it, show progress and refresh the results on a valid change.

### PB-025 · Refinement controls

Must, 5 points. Prerequisites 020.

Implement More upbeat, Less vocals, Older songs, Energy, Tempo and New vs. familiar. Apply controls to the profile and refresh the list. Label tag, genre, keyword and era approximations when measurements are missing.

### PB-026 · Refinement session state

Must, 5 points. Prerequisites 009.

Store an immutable original profile, current profile and bounded turn history. Apply changes cumulatively. Reset restores the original profile. Limit context and exclude personal data. Test multiple turns.

### PB-027 · Interpret refinement requests

Must, 8 points. Prerequisites 026, 008, 024.

Interpret a message against the current profile as a validated delta. For ambiguous input, ask for clarification and preserve current results and profile.

### PB-028 · Refinement changes the real results

Must, 3 points. Prerequisites 027.

On every accepted change, repeat search, verification and ranking. Highlight what changed. A controlled test must demonstrate a different result set or order.

### PB-029 · New versus familiar music

Should, 3 points. Prerequisites 025, 031.

Familiar favors saved or previously previewed tracks. New excludes both. Apply the preference alongside other controls. Explain a shortage of eligible tracks.

### PB-030 · Audio preview player

Must, 5 points. Prerequisites 019.

Offer play, pause and progress on available previews, limited to 30 seconds. Starting another stops the first. Show load failures. Disable missing previews with “No preview available” and keep save enabled.

### PB-031 · Save a track as favorite

Must, 3 points. Prerequisites 019.

Make add and remove idempotent. Persist favorites per user across sessions. Update the heart immediately and revert with a message if the request fails.

### PB-032 · View favorites

Must, 2 points. Prerequisites 031.

List saved tracks with artwork and preview controls. Suggest describing a mood when empty.

### PB-033 · Open the song in the provider

Could, 1 points. Prerequisites 019.

Open only the official validated provider link in a new tab. Required provider attribution applies regardless of this optional enhancement.

### PB-034 · Create and edit a mood collection

Must, 5 points. Prerequisites 002.

Start private. Require a validated name, mood tags and optional description. Allow an optional private source profile. Restrict edits to the owner and support tag filtering.

### PB-035 · Add and remove songs

Must, 3 points. Prerequisites 034, 019.

Add from results, favorites and history. Enforce one instance per collection. Removing a collection item leaves favorites intact.

### PB-036 · Reorder tracks

Must, 3 points. Prerequisites 035.

Persist ordered tracks. Provide move up/down and verify order after reload. Dragging is optional.

### PB-037 · Delete a collection

Must, 2 points. Prerequisites 034.

Confirm deletion, revoke any public link and preserve favorites and history.

### PB-038 · Smart collection naming

Must, 5 points. Prerequisites 035, 008, 058.

Suggest a labeled AI title and one- or two-sentence summary from permitted verified metadata and mood tags. Validate text, let the user accept or edit it and use a tag-based template on failure.

### PB-039 · Record mood entries

Must, 3 points. Prerequisites 007, 002.

Store the owner's original text, tags, emoji, interpreted profile and timestamp for each submitted search. Keep refinements related to that search.

### PB-040 · Record listening activity

Must, 3 points. Prerequisites 039, 030, 031, 035.

Attach preview starts, new favorites and collection additions to the relevant owned mood entry without blocking interaction. Record one event per action. Do not track playback duration.

### PB-041 · Timeline view

Must, 5 points. Prerequisites 039.

Show newest first, with mood text, date and associated tracks. Paginate, filter by date range and tag, and guide new users from the empty state.

### PB-042 · Mood history privacy

Must, 3 points. Prerequisites 039.

Only the authenticated owner may read history. Return 403 or 404 to others. Keep history and private mood text out of Admin views and public payloads. Test as a second user.

### PB-043 · Delete history

Should, 2 points. Prerequisites 041.

With confirmation, permanently remove one entry or the entire history and associated private events. Preserve independent favorites.

### PB-044 · Replay a past mood

Could, 2 points. Prerequisites 041.

Prefill mood input from a selected entry so the user can rerun it for fresh results.

### PB-045 · Mood insights

Could, 3 points. Prerequisites 041.

Chart the owner's most frequent tags by week or month using only that account's data.

### PB-046 · Publish a public collection

Must, 5 points. Prerequisites 004, 035.

Require the owner, active Curator mode, a name, at least one track and a public visibility confirmation before publishing.

### PB-047 · Shareable link

Must, 3 points. Prerequisites 046.

Issue a unique unguessable link with a copy button. Revoke on unpublish, hide or delete. A later publication gets a fresh link.

### PB-048 · View a shared collection

Must, 3 points. Prerequisites 047, 030.

Allow anonymous viewing of an active public collection with name, summary, public curator name, cover art and previews. Omit private data. Invalid or removed links get a friendly 404.

### PB-049 · Follow collections and view followed list

Must, 5 points. Prerequisites 048.

Signed-in users can follow and unfollow. Show curator, track count and current edits on the Followed page. Mark hidden or unpublished entries unavailable. Include an empty state and owner-visible follower count.

### PB-050 · Unpublish a collection

Should, 2 points. Prerequisites 046.

Allow manual unpublish back to private, immediately revoke the link and show edits to still-public collections without delay.

### PB-051 · Report a collection

Must, 3 points. Prerequisites 048.

Allow one report per signed-in user per public collection. Require a listed reason, accept an optional note and enqueue with status open.

### PB-052 · Review reported collections

Must, 5 points. Prerequisites 051.

Show reported collection, reason, date and status, oldest first. Support status filtering and inspection of the reported public content without revealing private history.

### PB-053 · Moderate content

Must, 3 points. Prerequisites 052.

Admin can dismiss the report, hide the collection or delete it. Show moderation status to the owner, revoke hidden/deleted links immediately and prevent republishing a hidden collection.

### PB-054 · API usage dashboard

Must, 3 points. Prerequisites 063, 014.

Show daily music API calls, cache hit ratio, 429s, LLM requests and tokens. Include latency, failures, fallback use and estimated cost when pricing is configured. Default to the last 30 days. Exclude personal data.

### PB-055 · Moderation audit log

Could, 2 points. Prerequisites 053.

Record immutable moderation events with Admin, target, action, reason and timestamp.

### PB-056 · Generate a daily mood mix

Must, 5 points. Prerequisites 020, 039.

On the first daily request, use recent moods, favorites and time of day in the grounded recommendation pipeline. For new users use time-based starter tags. Cache per user for the day. Generate a labeled AI title and description with a template fallback.

### PB-057 · Home feed display

Must, 3 points. Prerequisites 056, 019.

Put the mix on the home feed with artwork, previews, favorites and track/mix feedback. Cover loading, empty and retry states.

### PB-058 · Prompts stored in files

Must, 2 points. Prerequisites –.

Keep reviewed, versioned prompts in dedicated files. Load them centrally. No scattered inline prompts.

### PB-059 · Prompt injection defense

Must, 5 points. Prerequisites 058.

Separate instructions from escaped, delimited user and catalog data. Reject attempts to alter system behavior, disclose prompts or cause actions. Never execute model output. Add regression tests.

### PB-060 · Timeouts, retries, and token limits

Must, 3 points. Prerequisites –.

Configure model timeouts, retry cap, exponential backoff and token budgets. Handle 429 responses and avoid multiplying nested retries.

### PB-061 · Cache repeated LLM answers

Could, 3 points. Prerequisites 060.

Cache only permitted, validated, nonpersonal answers for equivalent normalized input and prompt version with TTL. Exclude user identifiers. Skip private or personalized payloads.

### PB-062 · Data minimization for prompts

Must, 2 points. Prerequisites 058.

Allow only the minimum sanitized mood data, allowed catalog fields and anonymous feedback. Omit names of users, emails, IDs, secrets and unrelated history. Assert outgoing payloads in tests.

### PB-063 · Logging and metrics

Must, 3 points. Prerequisites 060.

Record prompt version, service, latency, request outcome, status class, token counts, validation, fallback and cost where known. Populate the Admin dashboard without logging prompts or personal data.

### PB-064 · Evaluation set and test prompts

Must, 5 points. Prerequisites 020, 009.

Maintain at least 20 fixed mood cases with expected properties, including multilingual, emoji, edge and injection cases. Measure quality and grounding. Record actual results in the AI design document.

### PB-065 · Server-side input validation

Must, 3 points. Prerequisites 001.

Validate type, size, format, ranges and authorization on every endpoint. Use parameterized queries, escaped output and safe, actionable 4xx responses.

### PB-066 · Responsive layout

Should, 3 points. Prerequisites 019.

Ensure usable layouts from 360 px through desktop. Check cards, navigation, dialogs and player.

### PB-067 · Basic accessibility

Could, 3 points. Prerequisites 019.

Supply meaningful alt text, keyboard access, visible focus, accessible control names and adequate contrast.

### PB-068 · Rate limiting of our own API

Should, 3 points. Prerequisites 065.

Apply configurable per-user time-window limits on search and AI requests. Return 429 with a retry hint. Login throttling and upstream quota handling remain Must.

### PB-069 · One-command setup with Docker

Must, 5 points. Prerequisites 011.

Document the stack in Sprint 0. Start web, API, PostgreSQL and Redis with a single Compose command and documented configuration.

### PB-070 · CI pipeline

Must, 3 points. Prerequisites 069.

On every push, install locked dependencies, lint, type-check, build, run all offline tests and scan for secrets. Require successful CI to merge.

### PB-071 · Database migrations and seed data

Must, 3 points. Prerequisites 069.

Use versioned migrations. Seed one Listener, one Curator and one Admin plus example collections and mood history. Make reruns safe.

### PB-072 · AI tests with mocked LLM

Must, 3 points. Prerequisites 008, 059, 016.

Mock valid JSON, malformed responses, invented IDs, timeouts and hostile inputs. Unit-test profile validation, fallback ranking, cache keys and permissions.

### PB-073 · Integration tests for key journeys

Must, 5 points. Prerequisites 072.

Run the six chained journeys in section 08 in CI against mock catalog and model adapters.

### PB-074 · README and setup guide

Must, 2 points. Prerequisites 069.

Write a README covering the goal, architecture, setup, environment, migrations, seeds, tests, provider notes, limitations and troubleshooting.

### PB-075 · Live demo

Must, 3 points. Prerequisites 073, 083.

Prepare and rehearse a seeded live demo of UC1–UC8 and Mood Cards with an intentional fallback case. State which integrations are live.

### PB-076 · Requirements from use cases

Must, 3 points. Prerequisites –.

Link each use case and the extra to functional requirements, PB IDs, code, tests and demo steps. Keep the matrix current.

### PB-077 · Use case diagram

Must, 2 points. Prerequisites 076.

Produce a UML use-case diagram for Listener, Curator, Admin, guest, external music and LLM services, all eight use cases and Mood Cards.

### PB-078 · Class diagram

Must, 3 points. Prerequisites 076.

Show User, MoodEntry, MoodProfile, Track, Collection, CollectionTrack, Favorite, Follow, Report, Feedback, MoodCard, ApiUsageLog and their relationships plus the AI and catalog services in a UML class diagram.

### PB-079 · Sequence diagrams

Must, 5 points. Prerequisites 078.

Produce UML sequences for mood interpretation, grounded recommendations, conversational refinement, publish/share and moderation, including failures.

### PB-080 · Database schema

Must, 3 points. Prerequisites 078.

Deliver an ER diagram and PostgreSQL schema with matching tables, keys, relations, constraints and indexes. Reconcile with migrations.

### PB-081 · AI design document

Must, 8 points. Prerequisites –.

Write the eight AI design sections and answer the five course questions in section 08 during each feature's sprint. Include examples and measured evaluation results.

### PB-082 · Create and share a mood card

Must, 3 points. Prerequisites 020, 047.

From results, a Listener selects 1–5 distinct verified tracks. Generate one AI-labeled caption line with template fallback. Include mood text or emoji only after explicit confirmation. Issue an unguessable copyable link. Let its owner delete the card. Include analysis, mock tests and demo.

### PB-083 · View a mood card

Must, 3 points. Prerequisites 082, 030.

Let guests open an active card without login. Show caption, artwork, available previews and only the explicitly shared mood fields. Omit identity and history. Deleted or invalid links return a friendly 404.
