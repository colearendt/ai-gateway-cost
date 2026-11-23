# AI Gateway Cost

A Cloudflare Worker that tracks AI Gateway spend over time. It stores daily aggregates in D1 so history survives AI Gateway log retention, shows rolling week and month trends, projects month-end cost, and holds a monthly target, a funds pool, and follow-up annotations.

The app has no built-in login. Protect it with Cloudflare Access.

## Status

Early scaffold. Done so far:

- Pure aggregation, rolling-window and projection logic, with Vitest tests.
- D1 schema (`migrations/0001_init.sql`).
- Wrangler config and a placeholder Worker with a health route and a daily cron.

The Astro landing page is a placeholder. Log ingestion, the dashboard API, and dashboard controls are not implemented yet.

## Setup

Use Node.js 22.19 or newer.

```sh
npm install
npm test
npm run build
```

## Configuration

Wrangler config is in `wrangler.jsonc`. Secrets and variables for the Worker:

| Name | Purpose |
| --- | --- |
| `CF_ACCOUNT_ID` | Account that owns the AI Gateway |
| `CF_AI_GATEWAY_ID` | AI Gateway to read logs from |
| `CF_API_TOKEN` | API token with AI Gateway Read permission (`wrangler secret put CF_API_TOKEN`) |

The D1 database id is a placeholder. Create the database with `wrangler d1 create ai-gateway-cost`, put its id into `wrangler.jsonc`, then run `wrangler d1 migrations apply ai-gateway-cost --remote`.

## Deploy

`npm run deploy`, or use the Deploy to Cloudflare button once the repository is public on GitHub.
