# Side B • Mood-based music discovery

**Project contributors** · Amirhossein Salari and Saman Khonji

Project 07, Shiraz University. Describe a mood in words, tags or emoji, get a ranked list, adjust it, and save or share music. The local edition uses **40 fictional catalog records, a deterministic model simulator and a silent preview clock**. No paid key, audio, remote music or model traffic. Use only sample data on this machine.

**API budget is $0.** The demo requires no provider account. [Jamendo's noncommercial API and local-only Ollama](docs/provider-decision.md) are candidates for future evaluation. Both live modes remain disabled.

## Make it yours

[Try the 22 team ideas](docs/make-it-yours.md) in English or Persian. Begin in [Make it yours](http://localhost:3000/yours) with a ten-track journey, save it as vinyl or seal a private capsule. In [Connect](http://localhost:3000/connect) publish a wall selection, join [a listening club](http://localhost:3000/connect?clubs) or invite a friend to finish a four-song card. The prototype uses fictional metadata and silent previews throughout.

## English and فارسی

Use **فارسی** or **English** in the header. A browser that prefers Persian starts in Persian. An explicit choice takes priority and is stored in a first-party language cookie. Switching in place preserves edits and results. Persian uses a locally bundled Vazirmatn font, right-to-left navigation and Persian dates in history. Artist names, track titles and your own text stay as entered.

Try **عصر بارونی توی شیراز، یه کم دلتنگم** in Discover, then **آواز کمتر و آهنگ‌های قدیمی‌تر** in the refinement box. The offline matcher recognizes selected phrases in either language. It still returns fictional results. [Persian provider review](docs/provider-decision.md#persian-music) covers the proposed secondary metadata source and access limits.

Emoji stay as Unicode in the picker, editable text, history and shared content. The app prefers Apple Color Emoji when installed, then loads local [Fluentmoji](https://github.com/MARTYR-X-LTD/fluentmoji/releases/tag/v1.0.0) color font subsets as needed in browsers with COLRv1 support. No Apple font files are distributed. The operating system handles native dialogs and missing glyphs. Flags and joined sequences may look different by device. See the [font licenses](apps/web/public/emoji-licenses.txt).

## Run locally

Use Node 24 LTS and npm 11, with ports 3000 and 4000 free. Windows PowerShell commands from the repository root follow. On macOS or Linux use `npm` in place of `npm.cmd`. No environment file is required.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Try the listener demo** or create an account. Use [the health endpoint](http://localhost:3000/api/health) to verify the web proxy and API connection. Stop with Ctrl+C. For a production bundle of the local demo use `npm.cmd run build` and then `npm.cmd start`. Each launch migrates and seeds before accepting requests. A random session secret signs out users on restart unless a server-only SESSION_SECRET of at least 32 characters is configured. Saved data persists in `.data/`. Run one instance against that folder at a time.

|Demo role|Email|Local password|
|---|---|---|
|Listener|listener@demo.test|listen-local|
|Curator|curator@demo.test|listen-local|
|Admin|admin@demo.test|listen-local|

### Try Connect with a friend

Open [Connect](http://localhost:3000/connect) as the listener in one window and as the curator in a separate private window. Share a song as Aria, then react or request a chat as Nika. Only the recipient can accept. Try a private song letter, Guess My Mood or the joint mix. New accounts opt in from Profile. [Demo instructions and privacy settings](docs/social.md) explain the mock plans and local data. Use sample content with the shared accounts.

### Four services

With Docker Engine and Compose v2, run `docker compose up --build` from the root. The web service is bound to loopback port 3000. PostgreSQL 17, Redis 7 and the API stay inside the Compose network. Use `docker compose ps` to check health and `docker compose down` to stop while keeping the volume. Native and container data are separate. The Docker path awaits a real run. This configuration is for local development only.

## Architecture

Next.js Pages Router + React → same-origin Express 5 API → shared Zod contracts, PostgreSQL and Redis. The native path uses PGlite (embedded PostgreSQL) and an in-process TTL cache. Parameterized SQL and transactional migrations replace the proposed Prisma layer so the same schema runs without Docker. See [architecture](docs/architecture.md), [diagrams](docs/diagrams/), [AI design and evaluation](docs/ai-design.md) and [provider review](docs/provider-decision.md).

## Configuration and data

- `.env.example` names the available server settings. Native API configuration reads a root `.env` on startup. Keep real files out of Git. Demo defaults require no secrets. Never use the sample accounts or database credentials in production. The API rejects production and unapproved live modes. Provider keys, provider names, URLs and model fields are reserved for reviewed adapters.
- `APP_ORIGIN` must match the browser origin exactly. Keep `API_PORT=4000` unless also setting `INTERNAL_API` to the matching trusted API origin in the shell before building and starting Next. `WEB_PORT` defaults to 3000. The Compose file sets the service name at build and runtime. Use `localhost` in the browser, not another hostname.
- `DATABASE_URL` selects a dedicated PostgreSQL database. `REDIS_URL` selects Redis. Leave both empty for the native path. `SEED_DEMO=false` skips sample users. To run manually with the app stopped, use `npm.cmd run migrate` then `npm.cmd run seed`. The migration CLI uses the exported DATABASE_URL or local folder. Seed creates example data for new demo accounts only. It never overwrites an existing user's password.
- `CATALOG_TTL_SECONDS`, `PROVIDER_LIMIT_PER_MINUTE`, `SEARCH_LIMIT_PER_MINUTE`, `PROVIDER_TIMEOUT_MS`, `LLM_TIMEOUT_MS`, `LLM_MAX_TOKENS` and `MAX_RETRIES` configure limits. Default day boundary is midnight in `APP_TIMEZONE=UTC`. Price per million tokens is optional. Mocks supply no billed token counts.
- `MOCK_FAILURE` accepts none, malformed, timeout, outage or foreign for the model, and empty, 429 or catalog for the catalog. Restart and make a fresh search to see changes. Previously generated daily mixes remain stable.

## Verification

|Command|Purpose|
|---|---|
|`npm.cmd run lint`|ESLint|
|`npm.cmd run typecheck`|Strict workspace TypeScript|
|`npm.cmd test`|Vitest unit, database and Supertest journeys on isolated databases|
|`npm.cmd run eval:mock`|26 deterministic cases with grounding checks|
|`npm.cmd run bench`|Local p95 for two 30-request paths|
|`npm.cmd run build`|Generate cover assets, check types and build Next|
|`npm.cmd run test:e2e`|After build, with ports 3107 and 4000 free, run Playwright on fresh in-memory databases including a forced failure|
|`npm.cmd run diagrams`|Regenerate DOT schema and SVG exports from editable sources|

Browser tests use installed Chrome on Windows and Playwright Chromium elsewhere. Run `npx playwright install --with-deps chromium` on a fresh Linux CI runner. CI supplies TEST_DATABASE_URL and TEST_REDIS_URL for disposable service containers only. Never point tests at shared data.

## Troubleshooting

Use the workspace root. If PowerShell blocks npm scripts, use npm.cmd. For a 403 on writes, use the documented localhost origin. If another app is using the ports or embedded database, stop the other instance before running tests. A blank library after switching launch methods usually means that you changed databases. If the model is offline, look for the simplified matching notice. For a catalog failure, retry after service recovery. There is no automatic switch to another provider.

[Demo walkthrough](docs/demo.md) · [All requirements](docs/requirements.md) · [PB status](docs/progress.md) · [Commands and results](docs/verification.md)
