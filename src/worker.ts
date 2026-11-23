/// <reference types="@cloudflare/workers-types" />
import { PROJECTION_METHODS } from "./core/types";

export interface Env {
  DB: D1Database;
  CF_ACCOUNT_ID: string;
  CF_AI_GATEWAY_ID: string;
  CF_API_TOKEN: string;
}

// Placeholder API surface. Routes for logs ingestion, rolling trends,
// projections, settings and annotations are added test-first in later changes.
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/api/health") {
      return Response.json({ ok: true, projections: PROJECTION_METHODS });
    }
    return new Response("Not found", { status: 404 });
  },

  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    // Daily ingestion of AI Gateway logs into D1 is added in a later change.
    void env;
  },
} satisfies ExportedHandler<Env>;
