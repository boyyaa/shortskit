// Preset links: everything after "?" in the address can pre-fill a tool, so an AI assistant
// (ChatGPT, Claude, Gemini, …) can hand people a ready-to-go link. Full list in /llms.txt.
//
//   /?tool=vertical&app=tiktok&text=Wait%20for%20it&pos=top&speed=1.25
//   /?tool=scenes&every=1
//   /?tool=vertical&rank=Blue%20Bottle|Fritz|Anthracite&rankTitle=Best%20cafes&rankAt=2
(function () {
  // Some chat apps turn "&" into "&amp;" (or "%26amp;") when they render links; undo that.
  const q = new URLSearchParams(location.search.replace(/%26amp%3B|&amp%3B|&amp;/gi, "&"));
  if (![...q.keys()].length) return;
  const get = k => (q.get(k) || "").trim();
  const TOOLS = { vertical: "safezone", check: "safezone", safezone: "safezone", scenes: "extractor", thumbnail: "extractor", extractor: "extractor", stats: "safezone", motion: "safezone", rank: "safezone", top: "safezone" };
  const tool = TOOLS[get("tool").toLowerCase()] || (q.has("every") ? "extractor" : "safezone");
  const tab = document.querySelector(`.tab[data-tab="${tool}"]`);
  if (tab) tab.click();

  const notes = [];
  const label = (key, fallback) => (typeof t === "function" ? t(key) : fallback);

  if (tool === "safezone") {
    const p = {};
    ["app", "grid", "mode", "fill", "text", "pos", "style", "font", "color", "size", "speed", "zoom", "clips", "join", "rank", "rankTitle", "rankAt", "rankGap", "rankFrom", "rankPos", "chart", "chartTitle", "chartAt", "chartPos", "track"].forEach(k => { if (q.has(k)) p[k] = get(k); });
    if (p.app) p.app = p.app.toLowerCase().replace("instagram", "reels").replace("youtube", "shorts");
    Vertical.applyPreset(p);
    if (p.app) notes.push(label("p." + p.app, p.app));
    if (p.text) notes.push(`“${p.text.slice(0, 24)}${p.text.length > 24 ? "…" : ""}”`);
    if (p.pos) notes.push(label("tx." + (p.pos === "bottom" ? "bottom" : p.pos), p.pos));
    if (p.speed && p.speed !== "1") notes.push(`${p.speed}x`);
    if (p.zoom === "whole") notes.push(label("vz.fitAll", "whole"));
    if (p.rank) notes.push((typeof currentLang !== "undefined" && currentLang === "ko" ? "순위표 " : "ranking board ") + "TOP " + p.rank.split(/[|;]/).filter(x => x.trim()).length);
    if (p.chart) notes.push((typeof currentLang !== "undefined" && currentLang === "ko" ? "막대 차트 " : "bar chart ") + p.chart.split(/[|;]/).filter(x => x.trim()).length);
    if (p.clips) notes.push(label("clip.count", "{n} clips").replace("{n}", p.clips.split(",").length));
  }

  if (tool === "extractor" && q.has("every")) {
    Extractor.setPreferredInterval(get("every"));
    notes.push(`${get("every")}s`);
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
