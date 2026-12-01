import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const file = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const config = JSON.parse(file('wrangler.jsonc'));
const pkg = JSON.parse(file('package.json'));

it('points the Deploy to Cloudflare button at the public-source repository', () => {
  expect(file('README.md')).toContain('[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/colearendt/ai-gateway-cost)');
});

it('provides deploy-time Gateway and D1 fields without putting the token in plaintext vars', () => {
  expect(pkg.cloudflare.bindings).toEqual(expect.objectContaining({
    DB: expect.objectContaining({ description: expect.any(String) }),
    CF_ACCOUNT_ID: expect.objectContaining({ description: expect.any(String) }),
    CF_AI_GATEWAY_ID: expect.objectContaining({ description: expect.any(String) }),
    CF_API_TOKEN: expect.objectContaining({ description: expect.any(String) }),
  }));
  expect(config.vars).toEqual({ CF_ACCOUNT_ID: '', CF_AI_GATEWAY_ID: '' });
  expect(file('.dev.vars.example').trim()).toBe('CF_ACCOUNT_ID=\nCF_AI_GATEWAY_ID=\nCF_API_TOKEN=');
  expect(config.observability.logs).toMatchObject({enabled: true, invocation_logs: false});
  expect(config.d1_databases[0]).toMatchObject({ binding: 'DB', database_name: 'ai-gateway-cost' });
  expect(config.d1_databases[0].database_id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  expect(pkg.scripts.deploy).toMatch(/wrangler d1 migrations apply DB --remote && wrangler deploy/);
});

it('ships without a public endpoint before Access is configured', () => {
  expect(config.workers_dev).toBe(false);
  expect(config.preview_urls).toBe(false);
  expect(config.routes ?? []).toEqual([]);
  expect(config.route).toBeUndefined();
});
