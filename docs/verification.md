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

## Connect

The [two-account walkthrough](social.md) uses the existing offline app. Run browser tests with the regular demo stopped because they also use port 4000. Chrome and PGlite ran on Windows. Use test data only.

| Command | Result |
|---|---|
|`npm.cmd install --ignore-scripts --no-audit --no-fund --save-exact sharp@0.35.6`|Pinned the image processor as a direct dependency.|
|`npm.cmd run diagrams`|Generated eight diagrams including the schema for 26 tables.|
|`npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build`|Passed.|
|`npm.cmd run test -- tests/social.test.ts`|All seven [social API cases](../tests/social.test.ts) passed. They include photo resizing and visibility, reaction withdrawal, muted alerts, access checks after share revocation, consent, game secrecy, concurrent quotas, blocking and reporting.|
|`npm.cmd run test`|39 tests passed in five files.|
|`npm.cmd run eval:mock`|22 of 22 eligible cases matched, four expected rejections, 220 of 220 results verified in their pools.|
|`npm.cmd run test:e2e`|Seven normal Chrome journeys passed, followed by the simulated outage test. The [social journey](../tests/browser/social.spec.ts) uses two isolated browser contexts, a private save, a like, unread notification, song letters, a test plan change, a bilingual guessing game, 360-pixel Persian screens and a profile image reload.|
|`git diff --check`|Passed.|

I ran `npm.cmd start` against the persistent local database after the browser tests. The health and Persian Connect page requests both returned HTTP 200. The HTML set Persian and right-to-left direction. Signing in as the synthetic listener confirmed the opted-in Aria profile, Nika in the directory and 40 fixture tracks. The test signed out afterward.

```powershell
$health = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/api/health' -TimeoutSec 8
$health.StatusCode
$health.Content
$connect = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/connect' -Headers @{'Accept-Language'='fa-IR'} -TimeoutSec 8
$connect.StatusCode
$connect.Content -match 'lang="fa" dir="rtl"'
$connect.Content.Substring(0,90)
$ErrorActionPreference = 'Stop'
$headers = @{'X-Mood-Request'='1'}
$root = 'http://127.0.0.1:3000/api'
$login = Invoke-RestMethod -Uri "$root/auth/login" -Method Post -Headers $headers -ContentType "application/json" -Body '{"email":"listener@demo.test","password":"listen-local"}' -SessionVariable demoClient
$info = Invoke-RestMethod -Uri "$root/social" -WebSession $demoClient
[PSCustomObject]@{ demoProfile = ($info.me.alias -eq 'Aria' -and $info.me.listed); demoPartner = ($info.people.alias -contains 'Nika'); offlineSongs = $info.songs.Count }
Invoke-RestMethod -Uri "$root/auth/logout" -Method Post -Headers $headers -ContentType "application/json" -Body '{}' -WebSession $demoClient | Out-Null
```

The in-app alerts poll while a page is open. There is no push delivery, checkout, billing service, real music provider, live model or physical iOS device check. Large-directory performance, deployment and policy review are outstanding.

## Make it yours

The team requested the remaining ideas after the initial [GitHub snapshot](https://github.com/samankhonji/Mood-Based-Music-Discovery/tree/feature/offline-discovery). The subsequent work is on `feature/make-it-yours`. See [the walkthrough](make-it-yours.md) for all 22 pilot boundaries. The machine used Windows, Chrome, PGlite and the deterministic offline catalog. No paid API or live media request was made.

| Command | Local result |
|---|---|
|`npm.cmd run test -- tests/lab.test.ts`|Three [personal discovery API and algorithm tests](../tests/lab.test.ts) passed, including capsule privacy and fifth-song approval.|
|`npm.cmd run test -- tests/community.test.ts`|Five [community tests](../tests/community.test.ts) passed. Three accounts cover invitations, relay turns, ballot secrecy, anonymous consent, wall ownership and duet voting.|
|`npm.cmd run test`|47 tests passed in seven files including the expanded reply moderation, wall suggestion and hidden game answer checks.|
|`npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run build`|Passed. The production bundle includes both UI languages.|
|`npm.cmd run diagrams`|Eight diagrams exported. The schema contains 39 domain tables.|
|`npm.cmd run eval:mock`|All 22 eligible cases matched, four expected rejections, all 220 returned tracks verified.|
|`npm.cmd run test:e2e`|Nine normal journeys and one forced outage passed. New [personal discovery](../tests/browser/yours.spec.ts) and [club](../tests/browser/clubs.spec.ts) journeys cover publishing with a second account, a withdrawn URL, room voting, anonymous replies, a removed wall post and Persian mobile width.|
|`git diff --check` and `git diff --cached --check`|Passed.|

I restarted with `npm.cmd start` against the existing local database. The health check returned a healthy demo. The Persian page returned HTTP 200 with RTL markup. The local demo login returned 40 fixture tracks and the clubs endpoint returned HTTP 200.

```powershell
$ErrorActionPreference='Stop'
$root = 'http://localhost:3000'
$headers = @{'X-Mood-Request'='1'}
(Invoke-WebRequest -UseBasicParsing -Uri "$root/api/health" -TimeoutSec 8).Content
$ui=Invoke-WebRequest -UseBasicParsing -Uri "$root/yours" -Headers @{'Accept-Language'='fa-IR'} -TimeoutSec 8
$ui.StatusCode
$ui.Content -match 'lang="fa" dir="rtl"'
Invoke-RestMethod -Method Post -Uri "$root/api/auth/login" -ContentType 'application/json' -Headers $headers -Body '{"email":"listener@demo.test","password":"listen-local"}' -SessionVariable demoSession | Out-Null
try {
 $lab=Invoke-RestMethod -Uri "$root/api/social/lab" -WebSession $demoSession
 $clubs=Invoke-WebRequest -UseBasicParsing -Uri "$root/api/social/clubs" -WebSession $demoSession
 [PSCustomObject]@{tracks=$lab.catalog.Count; clubs=$clubs.StatusCode}
} finally {
 Invoke-RestMethod -Method Post -Uri "$root/api/auth/logout" -ContentType 'application/json' -Headers $headers -Body '{}' -WebSession $demoSession | Out-Null
}
```

The project extensions support PB-003, PB-006, PB-031–032, PB-042, PB-065–068, PB-073–074, PB-077–078, PB-080 and PB-082–083. The 22 pilot identifiers are separate from the 83 backlog stories. The smoke tests and demos use fictional samples. They cannot establish real regional coverage, sound quality, production privacy or Product Owner acceptance.

## Acceptance boundaries

- PB-011 requires approved rights, key, territory and a real metadata query with a valid preview URL. The simulated player is separate from authorized audio playback. No live model adapter or reviewed model account is configured.
- PB-069–071 need the Compose, stock database and Redis checks. Both YAML files parsed locally. Hosted CI and branch protection have not been verified here. The user reported agreement on the ideas. A code review, PR merge, Product Owner acceptance and team demo are still open.
- PB-033 and PB-061 remain deferred. There are no approved provider links or nonpersonal repeated model tasks selected for shared caching. The daily mix has independent per-user same-day persistence.
- Manual keyboard and assistive technology checks, more negative endpoint and concurrency tests, real-language relevance scoring, live token/cost counters and production hardening remain open. Scope and estimates are unchanged.
