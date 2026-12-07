// Preset links: everything after "?" in the address can pre-fill a tool, so an AI assistant
// (ChatGPT, Claude, Gemini, …) can hand people a ready-to-go link. Full list in /llms.txt.
//
//   /?tool=vertical&app=tiktok&text=Wait%20for%20it&pos=top&speed=1.25
//   /?tool=scenes&every=1
//   /?tool=stats&type=counter&title=Subscribers&to=10K&suffix=%2B
(function () {
  const q = new URLSearchParams(location.search);
  if (![...q.keys()].length) return;
  const get = k => (q.get(k) || "").trim();
  const TOOLS = { vertical: "safezone", check: "safezone", safezone: "safezone", scenes: "extractor", thumbnail: "extractor", extractor: "extractor", stats: "motion", motion: "motion" };
  const tool = TOOLS[get("tool").toLowerCase()] || (q.has("type") || q.has("to") ? "motion" : q.has("every") ? "extractor" : "safezone");
  const tab = document.querySelector(`.tab[data-tab="${tool}"]`);
  if (tab) tab.click();

  const notes = [];
  const label = (key, fallback) => (typeof t === "function" ? t(key) : fallback);

  if (tool === "safezone") {
    const p = {};
    ["app", "grid", "mode", "fill", "text", "pos", "style", "font", "color", "size", "speed", "zoom", "clips", "join"].forEach(k => { if (q.has(k)) p[k] = get(k); });
    if (p.app) p.app = p.app.toLowerCase().replace("instagram", "reels").replace("youtube", "shorts");
    Vertical.applyPreset(p);
    if (p.app) notes.push(label("p." + p.app, p.app));
    if (p.text) notes.push(`“${p.text.slice(0, 24)}${p.text.length > 24 ? "…" : ""}”`);
    if (p.pos) notes.push(label("tx." + (p.pos === "bottom" ? "bottom" : p.pos), p.pos));
    if (p.speed && p.speed !== "1") notes.push(`${p.speed}x`);
    if (p.zoom === "whole") notes.push(label("vz.fitAll", "whole"));
    if (p.clips) notes.push(label("clip.count", "{n} clips").replace("{n}", p.clips.split(",").length));
  }

  if (tool === "extractor" && q.has("every")) {
    Extractor.setPreferredInterval(get("every"));
    notes.push(`${get("every")}s`);
  }

  if (tool === "motion") {
    const type = ["counter", "bars", "timeline"].includes(get("type")) ? get("type") : "counter";
    const btn = document.querySelector(`#mo-type .seg-btn[data-type="${type}"]`);
    if (btn) btn.click();
    const set = (id, v) => { const el = document.getElementById(id); if (el && v !== "") { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); } };
    const map = {
      counter: { title: "c-title", from: "c-from", to: "c-to", prefix: "c-prefix", suffix: "c-suffix" },
      bars: { title: "b-title", a: "b-la", av: "b-va", b: "b-lb", bv: "b-vb", suffix: "b-suffix" },
      timeline: { title: "t-title" }
    }[type];
    Object.entries(map).forEach(([k, id]) => { if (q.has(k)) set(id, get(k)); });
    if (type === "timeline" && q.has("items")) set("t-items", get("items").split(";").map(s => s.trim()).filter(Boolean).join("\n"));
    const hex = v => (/^#?[0-9a-f]{6}$/i.test(v) ? "#" + v.replace("#", "") : "");
    if (q.has("bg")) set("m-bg", hex(get("bg")));
    if (q.has("fg")) set("m-fg", hex(get("fg")));
    if (q.has("accent")) set("m-accent", hex(get("accent")));
    if (q.has("dur")) document.querySelectorAll(".m-dur").forEach(el => { el.value = get("dur"); el.dispatchEvent(new Event("input", { bubbles: true })); });
    notes.push(label("mo." + type, type));
    if (q.has("title")) notes.push(`“${get("title")}”`);
  }

  // Tell people the page was set up for them.
  if (notes.length) {
    const bar = document.getElementById("ai-banner");
    const text = document.getElementById("ai-banner-text");
    const render = () => { text.textContent = label("ai.banner", "🤖 Set up from your link:") + " " + notes.join(" · ") + (tool === "motion" ? "" : " — " + label("ai.bannerDrop", "just add your video.")); };
    render();
    document.addEventListener("langchange", render);
    bar.hidden = false;
    document.getElementById("ai-banner-close").addEventListener("click", () => { bar.hidden = true; });
  }
})();
