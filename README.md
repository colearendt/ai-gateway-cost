# AI Gateway Cost

An internal dashboard for reported AI Gateway spend. It stores daily provider/model aggregates in D1 independently of Gateway log retention; no raw logs, prompts, or responses are stored. Cloudflare Access is the login boundary. Everyone allowed by the Access policy can edit shared settings and notes.

## What to expect on the first visit

- **Day one:** Set the monthly target and funds pool or add notes before importing. Click **Import recent logs** for today's reported cost and the newest available history. Today is in progress; no data is shown as a dash, not $0. Requests without prices are counted separately.
- **Week one:** The rolling 7-day window reports how many days are covered. Simple forecasts can appear after one completed, priced or verified idle day; linear trend waits for seven consecutive days. Early estimates are labeled with their sample size.
- **Month one:** The rolling 30-day window fills as days are imported. Month-to-date spend is separate from the rolling window. Forecasts disclose if they estimated any earlier unobserved days. The pool is a dated manual balance, not a live ledger.

The importer checks up to 30 earlier UTC days in batches. The manual action imports today and up to three earlier days per click; the daily 03:00 UTC job imports today and up to seven earlier days. An empty day from before tracking began is not assumed to be a zero-use day. Once collected, snapshots are kept for 400 days by default. Actual spend is based on the `cost` field in the Gateway logs, not an invoice. Import requires Gateway logging to be enabled. A day that exceeds the 100-page import limit or fails upstream is not published as a complete snapshot. Start with a lower-volume gateway for the first live trial.

## Local checks

Use Node.js 22.19 or newer.

```sh
npm install
npm test
npx tsc --noEmit
npm run build
npx wrangler d1 migrations apply ai-gateway-cost --local
npm run dev
```

## Private deployment

1. Create D1 with `npx wrangler d1 create ai-gateway-cost` and set the returned ID in `wrangler.jsonc`. The deploy script applies migrations using the `DB` binding.
2. Set `CF_ACCOUNT_ID` and `CF_AI_GATEWAY_ID` as Worker variables. Set `CF_API_TOKEN` with `npx wrangler secret put CF_API_TOKEN`, or in the Worker dashboard. Use an account-scoped token with AI Gateway Read or AI Gateway Metadata Read. For local use, set all three values in a gitignored `.dev.vars` file.
3. Configure Cloudflare Access to cover the **entire** intended custom hostname, including `/api/*`, before exposing the Worker there. Keep the `workers.dev` and preview URLs disabled. This app does **not** authenticate requests independently of Access.
4. Run `npm run deploy`, attach the protected custom hostname, and verify signed-out requests are blocked on both `/` and `/api/dashboard`. Sign in, click **Import recent logs**, and compare the latest completed day with the Gateway.

A Deploy to Cloudflare button still requires a public GitHub URL. Do not publish credentials, Gateway data, or internal Access settings with the source code.
