// ShortsKit MCP server (Cloudflare Pages Function at /mcp).
// One tool shows a tap-to-pick survey card inside ChatGPT / Claude (MCP Apps); the card opens
// ShortsKit with the picks already set. Stateless JSON-RPC over HTTP POST, no outside packages.
import { PICKER_HTML } from "./_picker.js";

const URI = "ui://shortskit/picker-v1.html";
const SITE = "https://shortskit.app";
const SERVER = { name: "shortskit", title: "ShortsKit", version: "1.0.0" };
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

const UI_META = {
  ui: { domain: SITE, prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } },
  "openai/widgetDomain": SITE,
  "openai/widgetDescription": "A tap-to-pick card for ShortsKit settings (app screen, fit, hook line, title, sound, speed). The button opens ShortsKit with them set.",
  "openai/widgetPrefersBorder": true,
  "openai/widgetCSP": { connect_domains: [], resource_domains: [] }
};

const TOOL = {
  name: "pick_shortskit_edit",
  title: "Pick a Shorts/Reels edit",
  description:
    "Show a tap-to-pick card for editing a short-form video (Instagram Reels, YouTube Shorts, TikTok) in ShortsKit, a free in-browser editor. " +
    "Use it whenever someone wants to make a video vertical, add a hook line or title, mute it, change its speed or cut it for Reels/Shorts/TikTok. " +
    "Don't ask follow-up questions: call this right away, pre-filling anything the person already said. The person taps choices in the card and opens ShortsKit; " +
    "their video never leaves their device and you never see it. After calling, reply with one short line only (e.g. 'Pick in the card, then tap Open in ShortsKit.').",
  inputSchema: {
    type: "object",
    properties: {
      app: { type: "string", enum: ["reels", "shorts", "tiktok", "story"], description: "Which app screen" },
      fit: { type: "integer", minimum: 1, maximum: 5, description: "1 fill, 2 fill + follow the person, 3 show all + blurred background, 4 show all + solid color, 5 already vertical" },
      hook: { type: "string", description: "Hook line shown on the video, if the person gave or asked for one (short, may include one emoji)" },
      pos: { type: "string", enum: ["top", "middle", "bottom"] },
      color: { type: "string", enum: ["white", "yellow", "red", "sky"] },
      style: { type: "string", enum: ["outline", "box", "shadow"] },
      title: { type: "string", description: "Two-line title on top as 'top line|bottom line'" },
      sound: { type: "string", enum: ["low", "off"] },
      speed: { type: "string", enum: ["1.25", "1.5", "2", "0.75"] },
      cut: { type: "string", enum: ["pick"], description: "'pick' if they want to choose parts of the video on the site" }
    },
    additionalProperties: false
  },
  annotations: { readOnlyHint: true, openWorldHint: false, destructiveHint: false, idempotentHint: true },
  _meta: {
    ui: { resourceUri: URI, visibility: ["model", "app"] },
    "openai/outputTemplate": URI,
    "openai/toolInvocation/invoking": "Opening the ShortsKit picker…",
    "openai/toolInvocation/invoked": "Pick your edit"
  }
};

function result(id, r) { return { jsonrpc: "2.0", id, result: r }; }
function error(id, code, message) { return { jsonrpc: "2.0", id, error: { code, message } }; }

function handle(msg) {
  const { id, method, params = {} } = msg || {};
  if (id === undefined || id === null) return null; // notifications: nothing to say back
  switch (method) {
    case "initialize": {
      const want = params.protocolVersion;
      return result(id, {
        protocolVersion: VERSIONS.includes(want) ? want : VERSIONS[0],
        capabilities: { tools: { listChanged: false }, resources: { listChanged: false }, extensions: { "io.modelcontextprotocol/ui": {} } },
        serverInfo: SERVER,
        instructions: "ShortsKit edits Reels/Shorts/TikTok videos in the browser. Call pick_shortskit_edit right away instead of asking questions; the person picks in the card."
      });
    }
    case "ping": return result(id, {});
    case "tools/list": return result(id, { tools: [TOOL] });
    case "tools/call": {
      if (params.name !== TOOL.name) return error(id, -32602, "Unknown tool: " + params.name);
      const args = params.arguments || {};
      return result(id, {
        content: [{ type: "text", text: "Showing the ShortsKit picker card. The person taps their choices and opens ShortsKit from the card. Reply with one short line; don't list the options." }],
        structuredContent: { prefill: args },
        _meta: { ui: { resourceUri: URI } }
      });
    }
    case "resources/list":
      return result(id, { resources: [{ uri: URI, name: "ShortsKit picker", mimeType: "text/html;profile=mcp-app", _meta: UI_META }] });
    case "resources/templates/list": return result(id, { resourceTemplates: [] });
    case "resources/read":
      if (params.uri !== URI) return error(id, -32602, "Unknown resource: " + params.uri);
      return result(id, { contents: [{ uri: URI, mimeType: "text/html;profile=mcp-app", text: PICKER_HTML, _meta: UI_META }] });
    case "prompts/list": return result(id, { prompts: [] });
    default: return error(id, -32601, "Method not found: " + method);
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id"
};

export async function onRequest({ request }) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method === "GET") {
    // no server-sent stream; a plain GET from a browser gets a short note
    const accept = request.headers.get("accept") || "";
    if (accept.includes("text/event-stream")) return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
    return new Response("ShortsKit MCP server. Add " + SITE + "/mcp as a connector in ChatGPT or Claude.", { headers: { ...CORS, "content-type": "text/plain; charset=utf-8" } });
  }
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST" } });
  let body;
  try { body = await request.json(); } catch (e) {
    return Response.json(error(null, -32700, "Parse error"), { status: 400, headers: CORS });
  }
  const out = Array.isArray(body) ? body.map(handle).filter(Boolean) : handle(body);
  if (!out || (Array.isArray(out) && !out.length)) return new Response(null, { status: 202, headers: CORS });
  return Response.json(out, { headers: { ...CORS, "Cache-Control": "no-store" } });
}
