# Local verification • 24 December 2026

Windows 10, Node v26.15.1 and npm 11.21.3. Target Node 24 LTS in Compose and CI. Local development used PGlite 0.6.4, an in-memory catalog cache, Vitest, Supertest and headless Chrome with Playwright. No protected audio, live catalog, model, external sign-in or deployment. The detailed PB ledger is [progress.md](progress.md).

## Reproducible checks

The following commands ran from the project root. Stop a running local demo before starting isolated browser tests or using standalone migration commands. PowerShell can use npm.cmd in place of npm to avoid script execution policy issues.

|Command|Observed result|
|---|---|
|`git status --short --branch`|Initially no repository. Initialized locally and created the feature branch.|
|`node -v`, `npm.cmd -v`|v26.15.1 and 11.21.3|
|`Get-Command docker,redis-server,psql,gitleaks -ErrorAction SilentlyContinue`|None on PATH. Compose startup, real Redis, standalone PostgreSQL and Gitleaks pending.|
|`npm.cmd ci --no-fund --no-audit`|322 packages installed from the single lockfile. npm warned about ESLint 9 deprecation and lifecycle approval for argon2 and esbuild. Both native dependencies ran successfully.|
|`npm.cmd run migrate`|Applied core and subsequently moderation migrations. Repeated migrations also passed in tests.|
|`npm.cmd run seed` twice|Each invocation reported 3 users, 2 moods and 2 collections.|
|`npm.cmd run diagrams`|Eight SVG exports and generated ER source for 17 domain tables. XML parse checked.|
|`npm.cmd run lint`|Passed.|
|`npm.cmd run typecheck`|Passed.|
|`$env:NEXT_TELEMETRY_DISABLED="1"` then `npm.cmd run build`|Passed. Generated 40 local covers and built the dynamic web route with Next 16.5.3.|
|`npm.cmd test`|28 passing tests in three files, including all six linked journeys, three moderation outcomes, audit protection and cleanup.|
|`npm.cmd run eval:mock`|26 fixtures. Four expected rejections. Valid profiles and tag matches each 22/22. No nominal fallback. 220/220 catalog identities verified, zero out of pool.|
|`npm.cmd run bench`|Cached search 6.88 ms p95 and 0 upstream calls. Uncached discovery 20.94 ms p95 and 120 simulated page calls.|
|`npm.cmd run test:e2e`|Three normal Chrome journeys and one forced malformed-output journey passed, with separate fresh DBs for the two runs.|
|`npm.cmd start`|Started the built demo, private API port 4000 and loopback web port 3000.|
|`Invoke-RestMethod -Uri http://localhost:3000/api/health`|Both ok and demo true through the web proxy.|
|`(Invoke-WebRequest -UseBasicParsing -Uri http://localhost:3000/).StatusCode`|200|

The benchmark measures full Supertest requests for a single signed-in account, 30 sequential samples per path, one warmup before cached reads, distinct tag combinations for uncached searches and nearest-rank p95. An initial attempt reached the default limit of 60/minute with warmup. The benchmark alone uses 90/minute. Both results met the suggested 300 ms and 5 s targets in this environment. They provide no estimate of network or production latency.

## Setup history

```powershell
git init -b main
git -c "safe.directory=C:/Users/Parthava/Documents/Music mood discovery" switch -c feature/offline-discovery
npm.cmd view next version --fetch-retries 1
npm.cmd install --save-exact --no-fund --no-audit next@16.5.3 react@19 react-dom@19 lucide-react express@5 express-session helmet argon2 zod@4 pg @electric-sql/pglite redis@5 tsx @fontsource-variable/manrope @fontsource-variable/space-grotesk
npm.cmd install -D --save-exact --no-fund --no-audit typescript@5.9 @types/node@24 @types/express@5 @types/express-session @types/react@19 @types/react-dom@19 @types/pg supertest @types/supertest @playwright/test vitest@4 eslint@9 typescript-eslint prettier @viz-js/viz
```

Use the lockfile command above for subsequent installations. The sandbox initially blocked the npm registry and localhost, and tsx could not read the sandbox identity. The corresponding commands succeeded with local user access. The new .git folder's owner was aligned with the workspace owner, preserving access rules. Ordinary Git status then succeeded without global exceptions.

Earlier failed assertions included an ambiguous label for the pre-2000 filter and sampling a Curator checkbox before the API completed. The browser suite now checks the profile text and waits for confirmed mode. Screenshot review exposed a dark-on-dark home button, corrected in the final build. The 360 px test also forces artwork load failure, checks inline fallback covers and verifies no horizontal document overflow.

## Persian interface

25 December 2026, local branch, offline providers, Chrome at 1280 and 360 pixels. Windows sandbox restrictions blocked Node user lookup and loopback requests. The affected commands passed with local process access.

|Command|Result|
|---|---|
|`npm.cmd run lint` and `npm.cmd run typecheck`|Passed.|
|`npm.cmd run build`|Passed, including type checks and the local font bundle.|
|`npm.cmd run test`|32 tests passed across four files. [Language tests](../tests/persian.test.ts) include all mood labels, Arabic keyboard variants, private text minimization and mock explanations.|
|`npm.cmd run eval:mock`|22 of 22 eligible cases matched, four expected rejections. All 220 results stayed in their candidate pools.|
|`npm.cmd run test:e2e`|Five browser journeys and one simulated outage passed. [Persian journeys](../tests/browser/persian.spec.ts) check the initial server response, language persistence, mid-edit switching, refinement, public card privacy, history, collection suggestions, mobile width and errors.|
|`git diff --check`|Passed.|

The Persian results use the same fictional recordings. Language support does not establish Persian catalog coverage, general Persian language understanding, cross-browser accessibility or preview rights.

## Acceptance boundaries

- PB-011 requires approved rights, key, territory and a real metadata query with a valid preview URL. The simulated player is separate from authorized audio playback. No live model adapter or reviewed model account is configured.
- PB-069–071 need the Compose, stock database and Redis checks. Both YAML files parsed locally. The GitHub workflow has not run. No branch protection, teammate review, PR merge, Product Owner acceptance or team demo has occurred.
- PB-033 and PB-061 remain deferred. There are no approved provider links or nonpersonal repeated model tasks selected for shared caching. The daily mix has independent per-user same-day persistence.
- Manual keyboard and assistive technology checks, more negative endpoint and concurrency tests, real-language relevance scoring, live token/cost counters and production hardening remain open. Scope and estimates are unchanged.
