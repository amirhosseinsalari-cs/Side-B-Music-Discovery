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

## Persian music

**Recommendation for the $0 course demo** — Keep Jamendo as the first catalog candidate. Evaluate MusicBrainz as the secondary source for identifying Persian artists, releases and recordings. Use it for metadata only. The project still runs entirely on fixtures. A Persian UI selection must never narrow music results by itself.

This review checked public listings and official terms on 25 December 2026. It did not exercise authenticated APIs, download music or establish playable coverage in any territory.

| Platform | Evidence of Persian music | Access and decision |
|---|---|---|
| MusicBrainz | [Googoosh recordings](https://musicbrainz.org/artist/0d9b88f3-054a-4f53-b447-2f3f503c8290/recordings), [Mohammad-Reza Shajarian](https://musicbrainz.org/artist/1e6c8164-a1a1-457f-9c39-efbef12942c6), [Hichkas](https://musicbrainz.org/artist/639aead7-906c-4503-8b1b-db1ffb78155e) and [Shervin Hajipour](https://musicbrainz.org/release/52f12641-5643-45d8-a9ff-bff581c7314e/details) cover several styles and eras. | The [public API](https://musicbrainz.org/doc/MusicBrainz_API) is free for noncommercial use. Identify the application with a meaningful User-Agent and serialize requests to at most one per second. Start with [CC0 core fields](https://musicbrainz.org/doc/About/Data_License). Tags, ratings and artwork need separate review. No audio entitlement. |
| Radio Javan | The [service](https://www.radiojavan.com/about) specializes in Persian music and reports tens of thousands of tracks. | No approved free developer route was verified. Its [terms](https://www.radiojavan.com/terms/) restrict automated collection without express permission. Exclude unofficial clients and scraping. |
| Last.fm | [Hichkas track listing](https://www.last.fm/music/Hichkas/_/Dastasho%2BMosht%2BKarde) and artist metadata. | Could help with tags. The [API notice](https://www.last.fm/sv/api) asks academic users to contact Last.fm beforehand. No approval or dependable preview path verified. |
| Apple iTunes Search | [A US storefront example](https://music.apple.com/us/song/89976309) confirms a Persian Googoosh release. | The archived [search documentation](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/Searching.html) specifies a storefront and about 20 calls per minute. [Promotional restrictions](https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/) apply to previews and artwork. Avoid using these assets in cards and the player. |
| TheAudioDB | [Googoosh](https://www.theaudiodb.com/artist/133903-Googoosh) and [Hichkas](https://www.theaudiodb.com/artist/161590-Hichkas) have profiles. | The [pricing table](https://www.theaudiodb.com/pricing) lists ID lookups for free and text search under a paid tier. The [application page](https://www.theaudiodb.com/api_apply.php) also restricts app access. Exclude it from the $0 search plan. |

### How to test the secondary source

1. Use public test names in both scripts, such as گوگوش and Googoosh, محمدرضا شجریان and Mohammad-Reza Shajarian, هیچکس and Hichkas. Compare stable MusicBrainz IDs. Check Arabic and Persian letter variants and joined or separated words. Never send a private mood, account data or history.
2. Measure matches for pop, classical, rap and newer independent releases separately. Look up recordings by verified artist ID, filter duplicates and distinguish recordings from releases. Check song language separately from artist nationality. One Iranian artist listing does not establish that a track is sung in Persian.
3. Keep each source's IDs and attribution. Match exact recording identifiers where possible. Never attach another recording's cover or clip by title alone. PB-013 still requires valid artwork and identity before a track enters recommendations. Keep missing previews unavailable. A metadata match alone cannot close PB-011 or PB-030.

## Exit criteria
Record approved provider, tier, territory, date and permission evidence for exact fields, attribution, art, preview, TTL, storage, public display and AI transfer. Run one nonpersonal metadata query with authorized credentials. Record only HTTP status group, count, field presence and a boolean for at least one valid HTTPS preview on an approved host. Never log URLs, headers, keys or audio. Verify missing preview separately. Use authorized user-provided local audio only for playback proof. Check model endpoint JSON, data handling and quota independently. No fallback from a failed live catalog to demo.
