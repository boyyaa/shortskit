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
    ["app", "grid", "mode", "fill", "text", "pos", "style", "font", "color", "size", "speed", "zoom", "cut", "clips", "join", "rank", "rankTitle", "rankAt", "rankGap", "rankFrom", "rankPos", "track", "sound", "title"].forEach(k => { if (q.has(k)) p[k] = get(k); });
    if (p.app) p.app = p.app.toLowerCase().replace("instagram", "reels").replace("youtube", "shorts");
    Vertical.applyPreset(p);
    if (p.app) notes.push(label("p." + p.app, p.app));
    if (p.text) notes.push(`“${p.text.slice(0, 24)}${p.text.length > 24 ? "…" : ""}”`);
    if (p.pos) notes.push(label("tx." + (p.pos === "bottom" ? "bottom" : p.pos), p.pos));
    if (p.speed && p.speed !== "1") notes.push(`${p.speed}x`);
    if (p.zoom === "whole") notes.push(label("vz.fitAll", "whole"));
    if (p.rank) notes.push((typeof currentLang !== "undefined" && currentLang === "ko" ? "순위표 " : "ranking board ") + "TOP " + p.rank.split(/[|;]/).filter(x => x.trim()).length);
    if (p.cut === "pick" && !p.clips) notes.push(label("ai.pick", "cut"));
    if (p.clips) notes.push(label("clip.count", "{n} clips").replace("{n}", p.clips.split(",").length));
  }

  if (tool === "extractor" && q.has("every")) {
    Extractor.setPreferredInterval(get("every"));
    notes.push(`${get("every")}s`);
  }

  // Show the picked settings inside the video box, so the chat and the page clearly match.
  const dropId = tool === "safezone" ? "vz-drop" : tool === "extractor" ? "ex-drop" : null;
  if (dropId && notes.length) {
    const ref = (get("utm_source") + " " + document.referrer).toLowerCase();
    const src = /chatgpt|openai/.test(ref) ? "ChatGPT" : /claude/.test(ref) ? "Claude" : /gemini|bard/.test(ref) ? "Gemini" : "AI";
    const ko = () => typeof currentLang !== "undefined" && currentLang === "ko";
    const K = (ko_, en) => (ko() ? ko_ : en);
    const COLORS = { white: ["흰색", "White"], yellow: ["노랑", "Yellow"], red: ["빨강", "Red"], pink: ["분홍", "Pink"], sky: ["하늘", "Sky"], blue: ["하늘", "Sky"], green: ["초록", "Green"], black: ["검정", "Black"] };
    const FONTS = { base: "tx.fBase", bold: "tx.fBold", dohyeon: "tx.fDohyeon", jua: "tx.fJua", pen: "tx.fPen" };
    const SIZES = { s: ["작게", "Small"], m: ["보통", "Medium"], l: ["크게", "Large"] };
    const sec = n => { n = +n; return isFinite(n) ? `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}` : ""; };
    const chips = () => {
      const L = [];
      if (tool === "extractor") { if (q.has("every")) L.push("📸 " + K(`${get("every")}초마다 한 장씩`, `one every ${get("every")}s`)); return L; }
      if (q.has("app")) L.push("📱 " + label("p." + get("app").toLowerCase().replace("instagram", "reels").replace("youtube", "shorts"), get("app")));
      if (q.has("mode")) L.push("📐 " + label(get("mode") === "blur" ? "rf.blur" : "rf.crop", get("mode")));
      if (q.get("track") === "1") L.push(label("ai.track", "track"));
      if (get("fill") === "color" && get("mode") === "blur") L.push("🎨 " + label(get("fill") === "color" ? "fill.color" : "fill.soft", get("fill")));
      if (q.has("text")) {
        L.push(`✏️ “${get("text").slice(0, 30)}${get("text").length > 30 ? "…" : ""}”`);
        const look = [];
        if (q.has("pos")) { const ps = get("pos") === "top" && q.has("title") ? "middle" : get("pos"); look.push(label("tx." + ps, ps)); } // a title takes the top
        if (FONTS[get("font")]) look.push(label(FONTS[get("font")], get("font")));
        const c = COLORS[get("color").toLowerCase()]; if (c) look.push(K(c[0], c[1]));
        if (q.has("style")) look.push(label("tx." + get("style"), get("style")));
        const z = SIZES[get("size")]; if (z) look.push(K(z[0], z[1]));
        if (look.length) L.push("🔤 " + look.join(" · "));
      }
      if (q.has("rank")) {
        const n = get("rank").split(/[|;]/).filter(x => x.trim()).length;
        L.push("🏆 " + (q.has("rankTitle") ? `“${get("rankTitle").slice(0, 20)}” · ` : "") + K(`순위표 ${n}개`, `ranking of ${n}`) + (q.has("rankAt") ? " · " + K(`${sec(get("rankAt"))}부터`, `from ${sec(get("rankAt"))}`) : ""));
      }
      if (q.has("title")) L.push("✨ " + get("title").split("|").map(x => x.trim()).filter(Boolean).join(" / ").slice(0, 40));
      if (/^(off|0|mute)$/i.test(get("sound"))) L.push(K("🔇 소리 끔", "🔇 Sound off")); else if (/^(low|0\.3)$/i.test(get("sound"))) L.push(K("🔉 소리 작게", "🔉 Sound low"));
      if (q.has("speed") && get("speed") !== "1") L.push("⏩ " + K(`${get("speed")}배속`, `${get("speed")}x`));
      if (get("cut") === "pick" && !q.has("clips")) L.push(label("ai.pick", "cut"));
      if (q.has("clips")) {
        const parts = get("clips").split(",").map(c => c.split("-")).filter(x => x.length === 2);
        parts.forEach(([a, b]) => L.push(tf("ai.clip", { a: +a, b: +b })));
        if (parts.length > 1) L.push("🔗 " + (q.get("join") === "1" ? label("ai.join", "join") : K("따로따로 저장", "separate files")));
      }
      return L;
    };
    const esc = x => x.replace(/[&<>]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[m]);
    const html = () => `<b>${esc(tf("ai.from", { src }))}</b><span>${chips().map(c => `<i>${esc(c)}</i>`).join("")}</span><em>${esc(tf("ai.hint", { src }))}</em>`;
    const drop = document.getElementById(dropId);
    const fileInput = drop.querySelector("input[type=file]");
    const box = document.createElement("span"); box.className = "fd-preset";
    drop.insertBefore(box, fileInput.nextSibling);
    // Phones show the preview first, so put a tappable copy at the top as well.
    const bar = document.getElementById("ai-banner"), top = document.createElement("label");
    top.htmlFor = fileInput.id; top.className = "fd-preset ai-preset-top"; bar.prepend(top); bar.classList.add("has-preset");
    window.AIPreset = { src, chips }; // the phone's "all set" sheet shows these once the video is in
    // What they asked AI for shows in the box, and what got set shows right under it.
    const inp = document.getElementById("cmd-input"), res = document.getElementById("cmd-result");
    if (inp && q.has("ask")) inp.value = get("ask").slice(0, 300);
    const paintRes = () => {
      if (!res) return;
      res.innerHTML = chips().map(c => `<span class="cmd-done">${esc(c)}</span>`).join("");
      res.hidden = false; document.getElementById("cmd-ex").hidden = true;
    };
    document.documentElement.classList.add("from-ai");
    const sub = document.querySelector('#vz-empty [data-i18n="vz.emptySub"]');
    if (sub && typeof t === "function") { sub.dataset.i18n = "ai.emptySub"; sub.textContent = t("ai.emptySub"); }
    paintRes(); document.addEventListener("langchange", () => setTimeout(paintRes));
    const paint = () => { box.innerHTML = top.innerHTML = html(); };
    paint(); document.addEventListener("langchange", () => setTimeout(paint));
    fileInput.addEventListener("change", () => { if (fileInput.files.length) bar.hidden = true; });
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
