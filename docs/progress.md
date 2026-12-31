# Delivery status • 25 December 2026

The `feature/make-it-yours` branch builds on the `feature/offline-discovery` snapshot in [Mood-Based-Music-Discovery](https://github.com/samankhonji/Mood-Based-Music-Discovery). The team selected offline mocks. [Requirements](requirements.md) cover UC1–UC8, the extra, priorities and acceptance details. See [checks](verification.md), [provider gate](provider-decision.md) and [demo](demo.md).

The user requested English and Persian UI support. [Bilingual checks](verification.md#persian-interface) extend the local evidence for PB-007, PB-009, PB-024–027, PB-034, PB-038, PB-066–067 and PB-082–083. The [Persian music review](provider-decision.md#persian-music) adds a secondary metadata recommendation for PB-011. No acceptance status or points changed.

The [Connect prototype](social.md) adds opt-in profiles, reactions, notifications and consent-based chat. The [social checks](verification.md#connect) extend local evidence for PB-003, PB-006, PB-031–032, PB-065–068, PB-073–074, PB-077–078, PB-080 and PB-082–083. The social ideas and simulated plans are additions. No new PB IDs, points or acceptance decisions were assigned.

The user reported team agreement on the 22 [Make it yours ideas](make-it-yours.md). The new branch adds local pilots for D01–D10 and S01–S12. [Verification](verification.md#make-it-yours) includes two- and three-account checks. The new features are separate from the original estimates and do not establish provider approval.

**No PB story is externally verified, merged or accepted.** Local means code with related local tests. Partial means a narrower implementation or check. Drafts require review. Open includes research or code awaiting operational proof. Dependencies in the After column remain formally open through acceptance. All work downstream of PB-011, including PB-016 and PB-069, is provisional. Mock metadata and simulated AI cannot establish live feasibility.

The Sprint 1 capacity checkpoint has zero accepted points out of 42. No measured velocity yet. Keep all 69 Must stories in scope. No course reduction proposed. Follow up first on the approved provider decision and clean Compose run, then hosted CI, security and privacy review, rehearsals, PR and PO sign-off.

|PB|Sprint|Priority / points|Goal|After|Status|Code or evidence|Next check|
|---|---|---|---|---|---|---|---|
|PB-001|1|Must 3|Register an account|–|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-002|1|Must 3|Log in and log out|001|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-003|1|Must 5|Role-based access control|002|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-004|4|Must 2|Enable Curator mode|003|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-005|Optional|Should 3|Delete account and personal data|002|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-006|Optional|Could 2|Edit profile|002|Local|app.ts, library.tsx · cleanup test|verify browser edit form|
|PB-007|1|Must 5|Mood input with text, tags and emoji|002|Local|contracts, ai.ts · core, journeys 1/6, eval|review real endpoint handling and language coverage|
|PB-008|1|Must 5|Validate all LLM output|–|Local|contracts, ai.ts · core, journeys 1/6, eval|review real endpoint handling and language coverage|
|PB-009|1|Must 8|LLM mood interpreter|007, 058, 060, 008|Local|contracts, ai.ts · core, journeys 1/6, eval|review real endpoint handling and language coverage|
|PB-010|1|Must 5|Rule-based fallback and degraded-mode notice|009|Local|contracts, ai.ts · core, journeys 1/6, eval|review real endpoint handling and language coverage|
|PB-011|0|Must 3|Select the music provider|–|Open|provider-decision.md · $0 API budget, Jamendo for evaluation and local-only Ollama for AI, mocks active|verify free access, rights, genre coverage and preview proof|
|PB-012|1|Must 5|Backend search gateway|011|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-013|1|Must 3|Validate and normalize catalog data|012|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-014|2|Must 3|Redis caching of catalog calls|012|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-015|3|Must 5|Rate-limit and outage handling|012, 014|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-016|0|Must 3|Mock music API for tests|011|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-017|2|Must 5|Search the catalog from a mood profile|009, 012, 013|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-018|2|Must 5|Verify every track|017|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-019|2|Must 5|Recommendation list with cover-art grid|017|Local|tracks.tsx, ai.ts · core, journeys 1/6, feedback|review real results, labels and artwork|
|PB-020|2|Must 8|LLM ranking with explanations|018, 058, 008|Local|tracks.tsx, ai.ts · core, journeys 1/6, feedback|review real results, labels and artwork|
|PB-021|3|Must 5|Feedback that re-ranks recommendations|020, 019|Local|tracks.tsx, ai.ts · core, journeys 1/6, feedback|review real results, labels and artwork|
|PB-022|2|Must 3|Ranking and explanation fallback|020|Local|tracks.tsx, ai.ts · core, journeys 1/6, feedback|review real results, labels and artwork|
|PB-023|Optional|Should 2|Result quality filters|017|Local|catalog.ts · core, journeys 1/6|verify approved pagination, Redis TTL and provider limits|
|PB-024|3|Must 5|Refinement chat input|020, 009|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-025|3|Must 5|Refinement controls|020|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-026|3|Must 5|Refinement session state|009|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-027|3|Must 8|Interpret refinement requests|026, 008, 024|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-028|4|Must 3|Refinement changes the real results|027|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-029|Optional|Should 3|New versus familiar music|025, 031|Local|discovery.ts, discover.tsx · journey 2, feedback, Chrome|repeat with live catalog and model|
|PB-030|3|Must 5|Audio preview player|019|Partial|player.ts, tracks.tsx · clock, mobile browser|authorized local audio and load failures|
|PB-031|2|Must 3|Save a track as favorite|019|Local|app.ts, tracks.tsx · journey 1, Chrome|confirm UX in review|
|PB-032|3|Must 2|View favorites|031|Local|app.ts, tracks.tsx · journey 1, Chrome|confirm UX in review|
|PB-033|Optional|Could 1|Open the song in the provider|019|Deferred|no approved track URLs|obtain official provider links|
|PB-034|4|Must 5|Create and edit a mood collection|002|Local|collections.ts, library.tsx · journey 3, mobile|review deletion, edits and real copy|
|PB-035|4|Must 3|Add and remove songs|034, 019|Local|collections.ts, library.tsx · journey 3, mobile|review deletion, edits and real copy|
|PB-036|4|Must 3|Reorder tracks|035|Local|collections.ts, library.tsx · journey 3, mobile|review deletion, edits and real copy|
|PB-037|4|Must 2|Delete a collection|034|Local|collections.ts, library.tsx · journey 3, mobile|review deletion, edits and real copy|
|PB-038|4|Must 5|Smart collection naming|035, 008, 058|Local|collections.ts, library.tsx · journey 3, mobile|review deletion, edits and real copy|
|PB-039|4|Must 3|Record mood entries|007, 002|Local|app.ts, discovery.ts · journeys 1, 2, 5, feedback|rehearse full history pagination and activity|
|PB-040|4|Must 3|Record listening activity|039, 030, 031, 035|Local|app.ts, discovery.ts · journeys 1, 2, 5, feedback|rehearse full history pagination and activity|
|PB-041|4|Must 5|Timeline view|039|Local|app.ts, discovery.ts · journeys 1, 2, 5, feedback|rehearse full history pagination and activity|
|PB-042|4|Must 3|Mood history privacy|039|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-043|Optional|Should 2|Delete history|041|Local|app.ts · journeys 1, 3–5, cold start, cleanup|check session expiry and deletion across devices|
|PB-044|Optional|Could 2|Replay a past mood|041|Local|library.tsx, app.ts · cleanup and Chrome|review weekly aggregation and replay|
|PB-045|Optional|Could 3|Mood insights|041|Local|library.tsx, app.ts · cleanup and Chrome|review weekly aggregation and replay|
|PB-046|5|Must 5|Publish a public collection|004, 035|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-047|5|Must 3|Shareable link|046|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-048|5|Must 3|View a shared collection|047, 030|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-049|5|Must 5|Follow collections and view followed list|048|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-050|Optional|Should 2|Unpublish a collection|046|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-051|5|Must 3|Report a collection|048|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-052|5|Must 5|Review reported collections|051|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-053|5|Must 3|Moderate content|052|Local|collections.ts, sharing.ts · journeys 3/4|review public UX and revocations with team|
|PB-054|6|Must 3|API usage dashboard|063, 014|Local|metrics.ts, reliability.ts · journey 5, core|check live token counts and pricing|
|PB-055|Optional|Could 2|Moderation audit log|053|Local|002_moderation.sql, sharing.ts · journey 4|review audit retention policy|
|PB-056|5|Must 5|Generate a daily mood mix|020, 039|Local|discovery.ts, studio.tsx · daily test, Chrome|verify live ranking, copy, day boundary|
|PB-057|5|Must 3|Home feed display|056, 019|Local|discovery.ts, studio.tsx · daily test, Chrome|verify live ranking, copy, day boundary|
|PB-058|0|Must 2|Prompts stored in files|–|Local|prompts, ai.ts, reliability.ts · core, journey 6|peer-review prompts and real quotas|
|PB-059|2|Must 5|Prompt injection defense|058|Local|prompts, ai.ts, reliability.ts · core, journey 6|peer-review prompts and real quotas|
|PB-060|0|Must 3|Timeouts, retries, and token limits|–|Local|prompts, ai.ts, reliability.ts · core, journey 6|peer-review prompts and real quotas|
|PB-061|Optional|Could 3|Cache repeated LLM answers|060|Deferred|excluded private and personalized requests|identify reusable nonpersonal task before caching|
|PB-062|2|Must 2|Data minimization for prompts|058|Local|prompts, ai.ts, reliability.ts · core, journey 6|peer-review prompts and real quotas|
|PB-063|6|Must 3|Logging and metrics|060|Local|metrics.ts, reliability.ts · journey 5, core|check live token counts and pricing|
|PB-064|6|Must 5|Evaluation set and test prompts|020, 009|Local|ai-design.md, tests/eval.ts · 26 cases|collect human and live model ratings|
|PB-065|2|Must 3|Server-side input validation|001|Partial|app.ts, contracts, reliability.ts · core, session tests|expand negative endpoint tests|
|PB-066|Optional|Should 3|Responsive layout|019|Partial|style.css, studio.tsx · Chrome 360 and 1280|manual keyboard, contrast and screen reader checks|
|PB-067|Optional|Could 3|Basic accessibility|019|Partial|style.css, studio.tsx · Chrome 360 and 1280|manual keyboard, contrast and screen reader checks|
|PB-068|Optional|Should 3|Rate limiting of our own API|065|Partial|app.ts, contracts, reliability.ts · core, session tests|expand negative endpoint tests|
|PB-069|0|Must 5|One-command setup with Docker|011|Open|compose.yaml, Dockerfile · local native path|start four services and check health twice|
|PB-070|0|Must 3|CI pipeline|069|Open|.github/workflows/offline.yml · local scripts|connect remote, run CI, set required checks|
|PB-071|0|Must 3|Database migrations and seed data|069|Local|db/migrations, seed.ts · seed twice|verify stock PostgreSQL on clean volume|
|PB-072|3|Must 3|AI tests with mocked LLM|008, 059, 016|Local|prompts, ai.ts, reliability.ts · core, journey 6|peer-review prompts and real quotas|
|PB-073|6|Must 5|Integration tests for key journeys|072|Local|journeys.test.ts · six journeys and browser subset|run in hosted CI|
|PB-074|6|Must 2|README and setup guide|069|Draft|README.md · local install and build|teammate clean-machine setup|
|PB-075|6|Must 3|Live demo|073, 083|Open|demo.md · scripted scenarios|full team rehearsal and live demonstration|
|PB-076|0|Must 3|Requirements from use cases|–|Draft|requirements.md · UC matrix and 83 criteria|team traceability review|
|PB-077|0|Must 2|Use case diagram|076|Draft|diagrams, db/migrations · generated sources|review UML, ER and hosted database|
|PB-078|0|Must 3|Class diagram|076|Draft|diagrams, db/migrations · generated sources|review UML, ER and hosted database|
|PB-079|6|Must 5|Sequence diagrams|078|Draft|diagrams, db/migrations · generated sources|review UML, ER and hosted database|
|PB-080|4|Must 3|Database schema|078|Draft|diagrams, db/migrations · generated sources|review UML, ER and hosted database|
|PB-081|6|Must 8|AI design document|–|Draft|ai-design.md, tests/eval.ts · 26 cases|collect human and live model ratings|
|PB-082|5|Must 3|Create and share a mood card|020, 047|Local|sharing.ts, discover.tsx · cards and Chrome guest read|review copy, opt-in and real previews|
|PB-083|6|Must 3|View a mood card|082, 030|Local|sharing.ts, discover.tsx · cards and Chrome guest read|review copy, opt-in and real previews|
