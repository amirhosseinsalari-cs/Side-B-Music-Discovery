# AI design and evaluation • Project 07

Version 1 contracts live in [the shared package](../packages/contracts/index.ts) and [AI adapter](../apps/api/ai.ts). The model has no storage, network or action tools. Its system message joins base.v1 with a task file from [prompts](../prompts/). User messages are separate JSON data envelopes. Deterministic adapters exercise these boundaries without transmitting any request. “AI · mock” denotes a simulator. “Rules” and “Template” identify recovery paths. An actual model is unverified.

## 1. Mood interpretation

The English and Persian interface shares canonical mood keys. The offline matcher normalizes keyboard forms of ی and ک, vowel marks and half-spaces on a temporary copy. A small set of Persian words and phrases maps to the existing cues for mood and refinement. Private history keeps the original text. The simulation cannot reliably interpret negation, slang or arbitrary sentences. The interface translates known mock explanations and captions locally. Collection suggestions use the editor's chosen language before the server records the suggestion, preserving its source label. No translation service receives user content.

1. A listener can describe a feeling without knowing genres. An eventual model could interpret nuance. The mock recognizes a limited dictionary and maps cues to a repeatable profile.
2. mood.v1 takes allowlisted tags and keywords derived from the validated input. “Rainy Sunday, a bit nostalgic” yields `{"tags":["calm","nostalgic"],"keywords":["rainy day","sunday"],"energy":0.3,"genres":["acoustic","indie"],"tempo":"slow","vocals":"any","yearBefore":null,"familiarity":"balanced"}`.
3. Only a signed-in owner may submit. Text is bounded to 300 graphemes. Empty or hostile input is rejected. Names, email, arbitrary free text and IDs stay out of prompts. Four fields are mandatory. Lists have at most eight unique terms, each 1–40 characters. Energy is bounded to 0–1. Normalization fills optional controls.
4. The default per-attempt model budget is five seconds with one retry and a 15-second operation deadline. Invalid JSON, timeout and outage lead to local rules and a visible notice. Unknown cues default to dreamy in this simulator.
5. Core tests exercise graphemes and hostile inputs. Journey 6 exercises failures. The fixed set below measures expected tags, with limited language breadth.

## 2. Grounded retrieval

1. Catalog lookup establishes whether a track exists. An interpreter can derive terms. Retrieval, permission checks and identity resolution are deterministic.
2. Given calm and acoustic terms, Gateway.pool requests up to four pages of ten plus one broader query for a short pool. Example identity `fixture:01` resolves to After Rain by June Meridian in the synthetic fixture only. Track requires a provider-qualified ID, title, artist and valid approved cover reference.
3. Normalization drops malformed records and deduplicates by ID and title plus artist. Bad optional values become absent. New excludes saves and preview starts. Cache keys cover provider, market, query, filters, page, limit and ID. No user rankings enter this cache.
4. Default three seconds per attempt, a single bounded retry with jitter and provider hints. Persistent failure returns 503 with retry. Empty success is separate. The app never fills a failed live query with fictional data.
5. Core tests cover missing fields, cache equivalence, 429, timeout and duplicates. The evaluation checks displayed identity against each exact pool. PB-011 blocks live proof.

## 3. Ranking and reasons

1. A listener needs a short list and a reason for each pick. A model can order candidates and write concise explanations.
2. rank.v1 takes a profile and at most 40 records containing ephemeral IDs, tags, genres, energy, year, BPM and anonymous preference. Example item in `items` is `{"id":"c1","score":0.63,"reason":"Its calm tags match your mood."}`.
3. Batch size is min(10, pool size). Scores must be finite in [0,1]. IDs must be unique current candidates. Only mapped catalog fields supply identity. The offline adapter accepts the supported feature-based reason phrases only. Explanations are at most two sentences and 240 characters.
4. Retry invalid batches once. If still invalid, use 70% tag overlap and 30% energy proximity, renormalize when unavailable, then apply controls and signed preferences. Replace an unsupported reason with grounded text. Surface simplified matching. Preserve missing facts.
5. Core tests inject foreign, duplicate and empty references, unsupported reasons and invalid scores. No live quality claim follows from simulator scores.

## 4. Feedback re-ranking

1. Preferences should affect future discoveries without disclosing identities. Scoring remains under server control. A ranker can consider an anonymous preference for each candidate.
2. PUT a signed vote of 1 or −1 against a visible track or owned mix. DELETE clears the vote. A downvote contributes −0.65 for an exact track, −0.18 for the artist or −0.07 for overlapping tags. A mix contributes 0.03 times its vote for a tag match.
3. Only the latest vote per target and owner survives. Aggregated preference is clamped to ±0.8. Familiar adds 0.85 for saves or previews. Ranking applies the adjustment to the base score in both paths. The mock selects the shortlist using adjusted scores and returns unadjusted model scores. No voter or catalog IDs are sent.
4. Feedback changes order only within verified candidates. Missing votes contribute zero. A failed update displays a retry action.
5. The feedback test checks order changes, New exclusions and Familiar promotion. Profile shows the current user's vote totals.

## 5. Conversational refinement

1. Follow-ups should build on earlier preferences. A model can convert language into a constrained change.
2. refine.v1 receives only the current profile and recognized cues. “More upbeat” returns `{"kind":"change","delta":{"energyDelta":0.2}}`. “Maybe?” produces `kind=clarify` and a short question.
3. Validate the delta, reject simultaneous absolute and relative energy, clamp merged energy, revalidate and query again. Only the owner may advance the current revision. Keep the root profile immutable and six changes. Controls bypass the model.
4. Failure uses the local cue mapping. Clarification preserves state. Stale requests return 409. A catalog error retains the last usable screen. Era and vocals are preferences with tagged approximations.
5. Journey 2 and Chrome exercise 0.3 → 0.5, reduced vocals, pre-2000 preference, changed ordering, clarification and reset.

## 6. Smart collection names

1. Organizing music is easier with an editable title and a short description. A model could synthesize a theme.
2. name.v1 receives allowed tags and up to ten verified feature records. Example output `{"title":"Calm Frequencies","summary":"A calm selection with a touch of acoustic."}`.
3. Owner-only. Title is 1–80 characters, summary 1–240 and up to two sentences. User changes require Save. Provenance is retained separately for unchanged title and summary.
4. On exhausted attempts use a tag-based title and summary and label the suggestion Template.
5. Journey 3 checks accepted provenance after editing the summary. Core tests force malformed copy.

## 7. Daily mix

1. First-time and returning listeners need an immediate starting point. Deterministic selection derives a profile. The ranker and mix.v1 supply ordered picks and copy.
2. Up to four recent mood profiles, six favorite tracks and a time-of-day tag feed the local profile. Morning cold start uses energetic. Only coarse tags, period and feature records reach the naming task. Title and summary use the collection schema.
3. The caller owns the daily record. Single-flight requests and unique owner/day keys keep successful mixes stable. No automatic mood history write. Midnight follows APP_TIMEZONE.
4. Ranking and naming degrade separately. Empty and failed catalog results are retryable and never persisted as completed mixes.
5. Concurrent requests, empty history, personalization, reload and next-day rollover are covered by the daily test. The browser checks the grid after login.

## 8. Mood Cards

1. A Listener can send a small set of tracks without exposing private history. A model can supply one caption.
2. card.v1 receives 1–5 selected verified feature records. Example `{"caption":"A little calm moment to share."}`. The preview shows the exact caption, titles, artists and selected private fields before confirmation.
3. Check owner, revision and distinct current items. The caption is plain text, one line, at most 120 characters. Separate confirmation allows original text or emoji. No username or history is serialized. A random independent link grants guest read access only.
4. The caption fallback is a labeled generic line. Deleted and malformed links return unavailable. Disabling Curator mode leaves these cards intact.
5. Tests cover zero, six and duplicate items, missing consent, explicit opt-in, fallback, guest fields, owner-only deletion, account revocation and a guest browser session.

## Measured mock results

24 December 2026, `npm.cmd run eval:mock` with [fixed cases](../tests/fixtures/moods.json). English, Spanish, Persian, Japanese, emoji, mixed feelings, boundaries and hostile inputs are included. Expected properties here are required tags. Rejections are counted separately.

|Metric|Observed|
|---|---|
|Expected rejection|4 / 4 of 26 inputs|
|Valid profiles among eligible inputs|22 / 22|
|All expected tags present|22 / 22|
|Fallback in the nominal sample|0 / 22|
|Displayed identity matches current pool|220 / 220|
|Out-of-pool display|0 / 220|
|At least one expected tag shared|220 / 220|

Synthetic features and deterministic mappings make these contract checks predictable. They do not measure real listening relevance. Forced-failure tests are separate. Live-model quality, real catalog coverage, latency and billed tokens remain unmeasured. For human review record blinded 1–5 fit ratings per track (1 contradicts the mood, 3 plausible, 5 excellent), sample count and disagreements. No ratings have been collected.
