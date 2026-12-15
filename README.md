# Gaplab — Futures Research

[Review 4 — Improve and Hand Off](https://gaplab-mnq-research.creamcedar20.chatgpt.site/integrated-build.html#improve-and-hand-off) · Returning users now open private history directly. A classmate retry is pending. Run the full checks with Node 24 using `npm run check` and `npm test`.

## Review 3 — Integrated Build

[Open the review](https://gaplab-mnq-research.creamcedar20.chatgpt.site/integrated-build.html) · [Practice replay](https://gaplab-mnq-research.creamcedar20.chatgpt.site/#practice) · [Account checks](tests/account.test.mjs)

The hosted replay now saves five-candle predictions in a server database. Sign in before predicting. Select Save round after the reveal, sign out, then sign back in and check My history. Settings supports a display name and password change. Browser research notes are separate. Earlier plan sections describe the original scope.

Use Node 24 from the repository root. Run `node worker/build.mjs` followed by `node tests/account.test.mjs`. The test runs the Worker against isolated in-memory SQLite with a D1 adapter. It covers incorrect credentials, cross-account isolation, expiration, repeated saves, password changes and persistence across login. The public service uses a D1 binding named DB. The build overlays hosted/ onto the original static demo, which remains available separately. A static file server alone cannot provide account features.

[Review 2 — Creative SPEC](https://gaplab-mnq-research.creamcedar20.chatgpt.site/spec.html) · [Page source](dist/spec.html)

[Final website](https://claude.ai/artifact/B1x4aqKP2giVQ4Uxp25t8J) · [Website](https://gaplab-mnq-research.creamcedar20.chatgpt.site) · [Report an issue](https://github.com/XimenaMacavilca12/gaplab-research/issues/new/choose) · [Contributing](CONTRIBUTING.md)

**Final website:** the finished Gaplab site is at <https://claude.ai/artifact/B1x4aqKP2giVQ4Uxp25t8J>. The earlier Website link stays as the research version.

A research workspace for comparing MNQ futures strategies with historical data, clear trading rules, and reproducible backtests.

## Research

- FVG and IFVG setups
- Opening-range breakouts and fades
- ICT-style sweep, structure-shift, and gap-retest setups
- Head-and-shoulders neckline breakouts
- Liquidity sweeps
- VWAP and Bollinger-band reversion
- MNQ/MES spread trading

The timeframe study compares one-, three-, and five-minute charts across morning, midday, and afternoon entry windows. Earlier sessions are used to select candidates; later sessions are reported separately.

Each report includes the rules, data sources, trade logs, rejected signals, costs, and data/code checksums. Order-flow/DOM scalping remains untested because historical order-book data was unavailable.

## Run locally

Use Node.js 22 or later and Python 3. No dependency installation is required.

```sh
npm run check
npm test
python3 -m http.server 8080 --directory dist
```

Open http://localhost:8080.

## Project structure

| Path | Contents |
| --- | --- |
| `dist/` | Website and research engines |
| `dist/evidence/` | Original historical FVG runs |
| `dist/study/` | Strategy comparison, inputs, and reports |
| `dist/time-study/` | Timeframe/session study and frozen method |
| `scripts/` | Report-generation scripts |
| `tests/` | Reproducibility and trading-logic checks |

## Rebuild reports

```sh
node scripts/build-evidence.mjs
node scripts/build-comparison.mjs
node scripts/build-time-study.mjs
npm test
```

Keep the inputs, rules, and report hashes consistent when changing a research engine. Source details and assumptions are recorded in each report.

## Reading the results

Results are historical simulations, not broker executions. Hit rates depend on the exact rules, sample size, costs, and market conditions. A high hit rate alone does not establish profitability.

The studies use limited samples, and some later sessions overlap earlier research. They do not establish a universal winner or a guaranteed setup. Imported candles stay in memory; notes and settings are stored in the browser. No live broker connection is enabled.

## Feedback

Use GitHub Issues to report bugs, question research results, or suggest features. Include the page, strategy, timeframe, session, and steps needed to reproduce the issue.

## Review 1 — Creative project plan

[GapLab research site](https://gaplab-mnq-research.creamcedar20.chatgpt.site) · [AI career research](https://ximena-ai-career-research.creamcedar20.chatgpt.site) · [Peer feedback #1](https://github.com/XimenaMacavilca12/gaplab-research/issues/1)

This revision records the plan separately from the existing research tools. Today the browser stores settings and notes. Accounts, server-side saves and private history below are proposed work.

### Question and choice

Can a student learning to read MNQ charts practice a decision without seeing the next candle, then find that decision later? A strategy dashboard lets students compare many results but can reveal the answer before they make a choice. A one-round replay needs only a chart, a prediction and an explanation. Start with replay. Keep the dashboard as reference material.

Show a fixed historical window with the next candle hidden. Ask whether the next close is higher or lower than the last visible close. Reveal both prices after submission and label equal closes “unchanged” without counting them as wrong. Leave out live orders, real money, leaderboards, social sharing and draggable indicators.

### Evidence and assumptions

- [Yahoo Finance MNQ data](https://query1.finance.yahoo.com/v8/finance/chart/MNQ%3DF?period1=1792627200&period2=1793318400&interval=1m) · [Archived source manifest](dist/time-study/source-manifest.json). Retrieved November 16, 2026. The first October 22–30 request recorded 10,073 one-minute bars. The manifest preserves dates and hashes. Use a frozen sample for repeatable rounds because the provider may stop serving older minute data.
- [Original peer report, November 16, 2026](https://github.com/XimenaMacavilca12/gaplab-research/issues/1). The reviewer found page shortcuts and actions in the same upper-right area. Color did not reliably distinguish them. **Decision: investigate.** Keep navigation separate from Predict and Reveal in the planned replay. This feedback does not prove that beginners prefer replay.
- [Existing timeframe checks](tests/time-study.test.mjs) verify input hashes and compare 54 study combinations. These later records inform this revision. They do not establish a classroom review by November 12 or prove future trading performance.

**Uncertainty:** Will hiding the next candle make the decision clearer or confuse new users? Give five classmates a sample round and ask them to predict, explain the result and reopen it. Use a stopwatch and an anonymous tally. Target four of five finishing without hints in 90 seconds. If they get stuck, record which control they tried and revise that step before adding tools. No results collected yet.

### Five stories in build order

Ximena owns each story. Review roles are proposed until a classmate agrees.

| Order and student goal | Expected result | Needs | Reviewer |
| --- | --- | --- | --- |
| 1. Sign in and sign out | A valid login opens practice. Signing out blocks private pages. | Auth configuration and two test users | Classmate A |
| 2. Predict up or down | The hidden close appears only after a valid choice, with the correct explanation. | 1 and a fixed chart | Classmate B |
| 3. Save a result | One round saves once, even on a double click, and survives restart. | 2 and database schema | Classmate A |
| 4. Reopen my history | My newest result appears first. Another account cannot read it by URL. | 3 and owner policies | Classmate B |
| 5. Update my display name | A trimmed name of 1–30 characters persists after login. Other profiles stay unchanged. | 1, then regression check after 4 | Classmate A |

### How the pieces fit

Browser → authenticated server → round rules → database → private history. The browser sends a round ID and direction. The server reads the next close from its own fixture, derives the owner from the session and computes the outcome. Never trust a client-supplied owner or result.

| Proposed module | Responsibility |
| --- | --- |
| practice-view | Render the chart, text prices, controls and feedback. |
| session | Check identity and end sessions. |
| round-rules | Compare closes and return a result without network calls. |
| rounds-api | Validate input and coordinate scoring and saving. |
| records | Save and fetch owner-scoped attempts and profiles. |

Keep rules separate from storage so a unit test can supply prices directly. Use a small records interface so the API can use a test store. A Strategy class for every prediction mode would add complexity for one comparison. Start with a pure function and revisit if modes multiply.

**Hosting and cost:** Static HTML and browser storage are cheap to operate and easy to prototype but cannot enforce account boundaries. A self-hosted Node server with SQLite needs a persistent disk, backups and authentication maintenance. Plan for the current JavaScript UI plus a managed Postgres and authentication service with a server function. Check usage limits, backup availability and price before enabling paid hosting. No paid service is required to read the current research.

**Privacy and persistence:** Use HTTPS and managed sign-in. Keep privileged keys on the server. Store profiles (user ID, display name) and attempts (owner ID, round ID, choice, visible close, next close, outcome, timestamp). Enforce owner checks in queries and database row policies for reads and writes. Use a unique owner/round key to prevent duplicate saves. Keep versioned migrations and test restoration with synthetic records. No broker credentials or real account data.

### Verification plan

| Level | Data and expected check | Where |
| --- | --- | --- |
| Unit | Compare 100 with 101, 99 and 100. Check both directions, unchanged, missing price and invalid direction. | Local and proposed CI |
| Integration | Users A and B save separate attempts. Repeat a save, restart, reject unauthenticated requests and cross-user reads and edits. Test names of length 0, 1, 30 and 31. | Local test database and isolated CI |
| End to end | Sign in, predict, save, reload, find history, rename, sign out and switch users. Try a failed save and retry. | Proposed Chromium checks and manual phone review |

Current local checks use Node 22 or newer. Run `npm run check` for syntax and `npm test` for the four research suites. Serve with `python3 -m http.server 8080 --directory dist`. These commands do not test the proposed accounts.

Planned tooling after installation: run `npx prettier --check .`, `npx eslint dist tests`, `npx tsc --allowJs --checkJs --noEmit dist/round-rules.mjs` and `npx playwright test`. Run formatting, lint, static checks and tests on pushes and pull requests with synthetic fixtures. Reproduce a failure locally, fix the smallest failing case and rerun the full suite before merging. This is a CI plan, not a passing run.

At 375 px and on a phone, check chart labels and controls without horizontal scrolling. Use Tab, Shift+Tab, Enter and Space. Check visible focus, text equivalents for prices and an announced result that does not depend on color.

### Review and next step

Start with one fixed prediction and reveal. Ask a classmate to find the timeframe study and identify which control changes the current page. Record confusion in [issue #1](https://github.com/XimenaMacavilca12/gaplab-research/issues/1), link any accepted change and its checks, and request a retry. The issue was already closed when reviewed. A retry remains unverified.

AI assisted with the research review, story suggestions and organization of this plan. The next decision is whether the first replay is clear enough to justify building account storage.
