// Cloudflare Worker: /mcp is the ShortsKit MCP server; everything else is the static site.
import { onRequest } from "./mcp.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/mcp" || url.pathname === "/mcp/") return onRequest({ request });
    return env.ASSETS.fetch(request);
  }
};
