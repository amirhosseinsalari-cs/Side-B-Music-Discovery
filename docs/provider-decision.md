# PB-011 • Open as of 25 December 2026

## Decision for a $0 API budget

Choose **Jamendo's free noncommercial read API** for the first catalog evaluation and **Ollama in local-only mode** for model evaluation. The budget applies to both. Exclude paid plans, metered cloud inference, billable overages and trials that convert to paid service. If free access is unavailable or exhausted, keep the offline demo usable and report the limitation. Never switch a live request to a paid provider.

The working demo still uses the synthetic catalog, mock model and silent clock. Neither candidate is connected. No app credentials, territory, actual search, valid preview URL, rights clearance or live AI output has been verified. PB-011 stays open.

### Catalog choice

- [Jamendo's noncommercial plan](https://developer.jamendo.com/v3.0) lists up to 35,000 API requests per month. [API terms](https://devportal.jamendo.com/api_terms_of_use) permit free noncommercial use. Verify a free read-only plan in the [developer portal](https://devportal.jamendo.com/) and use a project-specific [client ID](https://developer.jamendo.com/v3.0/authentication) only on the server. Avoid user-account permissions. Side B owns its sign-in, favorites and collections.
- [Track search](https://developer.jamendo.com/v3.0/tracks) supports tags, genre, theme, speed bands and vocal or instrumental filters. Pagination uses offset and limit, default 10 and maximum 200. A limit of 40 would target the PB-017 pool in one call when available. Count upstream attempts, including retries, against the monthly allowance. The current demo's per-minute throttle alone cannot enforce a monthly quota.
- Jamendo focuses on [independent artists](https://support-artist.jamendo.com/). Mainstream releases and every genre cannot be guaranteed. Label approximate energy and tempo filters and keep absent measurements unknown.
- Verify that a search returns a permitted preview URL. The track reference documents audio fields without establishing a dedicated preview. Do not count a full stream as proof. Keep the silent clock for mock playback and the missing-preview state for unavailable clips.
- The terms require credit to the artist and Jamendo, a direct link to each source and only operationally necessary caching. Confirm permitted artwork, retention, public collections, guest Mood Cards and use of selected metadata in the model. Local processing still requires permission.

### Model choice

[Ollama's local runtime](https://ollama.com/pricing) can run a compatible model on existing hardware without API fees. For a future adapter, use a locally installed model with suitable license terms, [disable cloud features](https://docs.ollama.com/faq) with `OLLAMA_NO_CLOUD=1` on the Ollama server, and restrict requests to the loopback service. Use [structured outputs](https://docs.ollama.com/capabilities/structured-outputs) and retain independent schema validation, timeouts and local fallback. Model compatibility, available memory and generation latency still need a local test.

### Proposed breadth check

With approved metadata access, query representative broad, niche and regional styles in the intended market. Include pop, rock, hip-hop, electronic, metal, jazz, classical, folk, country, Latin, Afrobeats, K-pop and Persian traditional and pop. Record aggregate counts of distinct valid records, artwork, genre tags, BPM, vocal fields and valid preview references per style. Compare with PB-017's target of 30–50 candidates and report any group below 20. Do not fetch audio. A sample can show gaps and cannot establish universal coverage.

### Alternatives reviewed

|Candidate|Access, retrieval and fields|Limits and decision|
|---|---|---|
|Spotify|[Personal access](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers) describes a Premium owner and up to five additional users. [Search](https://developer.spotify.com/personal/documentation/web-api/reference/search) uses market, offset and 1–10 results per type, default 5. Track IDs, name, artists, album art and release date are useful. Genre filters do not guarantee track tags. No dependable energy, BPM or preview for this integration.|[Quotas](https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal) can return 429, distinguish quota failures from Retry-After. Numerical allowance unverified. [Policy III.14](https://developer.spotify.com/policy) prohibits AI ingestion. The page served during review shows an effective date of 7 January 2027. Confirm applicable dated terms separately. Exclude Spotify from this flow. Artwork attribution and links would still be needed. No approved cache duration, redistribution or public copies assumed.|
|Last.fm|[Title search](https://www.last.fm/de/api/show/track.search) needs a key, page and limit (default 30), returns track, artist, link and image fields. [Tag charts](https://www.last.fm/fr/api/show/tag.getTopTracks) support paging. Verify identifier/MBID completeness, usable images and actual page cap.|Error 29 signals throttling. Numeric quota, issuance for this course, usable preview, year, BPM, energy, cache/retention, attribution, public display and LLM transfer remain unverified. Insufficient proof.|
|Deezer|[Community manager, 30 November](https://en.deezercommunity.com/features-feedback-44/request-for-permission-to-use-the-deezer-api-for-a-commercial-web-application-83619?postid=269448) reports registration unavailable. [Search reference](https://developers.deezer.com/api/search) inaccessible on review. No existing approved app supplied.|Page size, pagination, IDs, names, artists, covers, genre, BPM/energy/year, preview coverage, quotas, attribution, caching/retention, sharing and model permission all unresolved. Do not depend on legacy examples.|
|MassiveMusic (7digital)|[Broad catalog](https://massivemusic.com/services/platform-music-delivery-services/api-music-delivery) and [enhanced metadata](https://docs.massivemusic.com/docs/enhanced-metadata-tags) made it the previous preference for genre breadth.|[Client-managed access](https://docs.massivemusic.com/docs/support) has no verified ongoing free student plan for this project. Excluded under the $0 requirement.|

## Exit criteria
Record approved provider, tier, territory, date and permission evidence for exact fields, attribution, art, preview, TTL, storage, public display and AI transfer. Run one nonpersonal metadata query with authorized credentials. Record only HTTP status group, count, field presence and a boolean for at least one valid HTTPS preview on an approved host. Never log URLs, headers, keys or audio. Verify missing preview separately. Use authorized user-provided local audio only for playback proof. Check model endpoint JSON, data handling and quota independently. No fallback from a failed live catalog to demo.
