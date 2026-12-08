// The in-chat survey card (MCP Apps view). Plain HTML/JS, no outside files.
// Tap choices → one button opens ShortsKit with everything set. Works in ChatGPT and Claude.
export const PICKER_HTML = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  :root { color-scheme: light dark; --bg: #ffffff; --fg: #15151c; --sub: #6b6b7b; --chip: #f1f0f7; --line: #e4e2ef; --acc: #7c5cff; }
  @media (prefers-color-scheme: dark) { :root { --bg: #17171f; --fg: #f3f3f7; --sub: #a3a3b5; --chip: #24242f; --line: #2e2e3b; } }
  html.dark { --bg: #17171f; --fg: #f3f3f7; --sub: #a3a3b5; --chip: #24242f; --line: #2e2e3b; }
  html.light { --bg: #ffffff; --fg: #15151c; --sub: #6b6b7b; --chip: #f1f0f7; --line: #e4e2ef; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 14px/1.35 -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", sans-serif; }
  .wrap { padding: 14px 14px 12px; }
  h1 { font-size: 16px; margin: 0 0 2px; }
  .lead { color: var(--sub); font-size: 13px; margin: 0 0 10px; }
  .row { padding: 8px 0; border-top: 1px solid var(--line); }
  .row[hidden] { display: none; }
  .q { font-size: 12.5px; font-weight: 700; color: var(--sub); margin-bottom: 6px; }
  .opts { display: flex; flex-wrap: wrap; gap: 6px; }
  .opts button { border: 1.5px solid transparent; background: var(--chip); color: var(--fg); border-radius: 999px; padding: 7px 11px; font: inherit; font-size: 13.5px; cursor: pointer; }
  .opts button.on { border-color: var(--acc); background: color-mix(in srgb, var(--acc) 18%, var(--bg)); font-weight: 700; }
  .go { display: block; width: 100%; margin-top: 12px; border: 0; border-radius: 14px; padding: 14px; font: inherit; font-size: 16px; font-weight: 800; color: #fff;
    background: linear-gradient(90deg, #7c5cff, #5a8bff); cursor: pointer; text-align: center; text-decoration: none; }
  .note { color: var(--sub); font-size: 12px; text-align: center; margin: 8px 0 0; word-break: break-all; }
  .note a { color: var(--acc); }
</style></head>
<body><div class="wrap">
  <h1 id="t-title"></h1>
  <p class="lead" id="t-lead"></p>
  <div id="rows"></div>
  <a class="go" id="go" href="https://shortskit.app/" target="_blank" rel="noopener"></a>
  <p class="note" id="note"></p>
</div>
<script>
(function () {
  var ko = /^ko/i.test(navigator.language || "");
  var T = function (k, e) { return ko ? k : e; };
  // [key, question, [[label, params], ...], default index, showIf]
  var extra = {};
  function makeRows() { var R = [
    ["app", T("앱 화면", "App screen"), [[T("릴스", "Reels"), { app: "reels" }], [T("쇼츠", "Shorts"), { app: "shorts" }], [T("틱톡", "TikTok"), { app: "tiktok" }], [T("스토리", "Story"), { app: "story" }]], 0],
    ["fit", T("화면 맞추기 (가로 영상)", "Fit (horizontal video)"), [[T("꽉 채우기", "Fill"), { mode: "crop" }], [T("꽉 채우기 + 사람 따라가기", "Fill + follow the person"), { mode: "crop", track: "1" }],
      [T("전체 보이기 + 흐린 배경", "Show all + blur"), { mode: "blur", fill: "soft" }], [T("전체 보이기 + 단색 배경", "Show all + solid color"), { mode: "blur", fill: "color" }], [T("원래 세로 영상", "Already vertical"), {}]], 0],
    ["hook", T("첫 문구", "Hook line"), [[T("넣지 않기", "None"), {}], [T("이거 모르면 손해 😮", "Don't miss this 😮"), { text: T("이거 모르면 손해 😮", "Don't miss this 😮") }],
      [T("끝까지 보세요 👀", "Watch till the end 👀"), { text: T("끝까지 보세요 👀", "Watch till the end 👀") }], [T("솔직 후기 ✨", "Honest review ✨"), { text: T("솔직 후기 ✨", "Honest review ✨") }],
      [T("3초만 집중! 🔥", "3 seconds, focus! 🔥"), { text: T("3초만 집중! 🔥", "3 seconds, focus! 🔥") }]], 0],
    ["pos", T("문구 위치", "Line position"), [[T("위", "Top"), { pos: "top" }], [T("가운데", "Middle"), { pos: "middle" }], [T("아래", "Bottom"), { pos: "bottom" }]], 0, "hook"],
    ["color", T("글자색", "Text color"), [[T("흰색", "White"), { color: "white" }], [T("노랑", "Yellow"), { color: "yellow" }], [T("빨강", "Red"), { color: "red" }], [T("하늘", "Sky"), { color: "sky" }]], 0, "hook"],
    ["style", T("글자 모양", "Text look"), [[T("테두리", "Outline"), { style: "outline" }], [T("박스", "Box"), { style: "box" }], [T("그림자", "Shadow"), { style: "shadow" }]], 0, "hook"],
    ["title", T("위쪽 제목 두 줄", "Two-line title on top"), [[T("넣지 않기", "None"), {}], [T("꿀팁형: 모르면 손해 / 꼭 알아야 할 3가지", "Tips: Don't miss this / 3 things to know"), { title: T("모르면 손해|꼭 알아야 할 3가지", "Don't miss this|3 things to know") }],
      [T("후기형: 솔직 후기 / 써 보니 결론은?", "Review: Honest review / My verdict?"), { title: T("솔직 후기|써 보니 결론은?", "Honest review|My verdict?") }],
      [T("경고형: ⚠️ 주의 / 이거 절대 하지 마세요", "Warning: ⚠️ Careful / Never do this"), { title: T("⚠️ 주의|이거 절대 하지 마세요", "⚠️ Careful|Never do this") }]], 0],
    ["sound", T("소리", "Sound"), [[T("그대로", "Keep"), {}], [T("작게", "Low"), { sound: "low" }], [T("끄기", "Off"), { sound: "off" }]], 0],
    ["speed", T("속도", "Speed"), [[T("1배", "1x"), {}], ["1.25" + T("배", "x"), { speed: "1.25" }], ["1.5" + T("배", "x"), { speed: "1.5" }], ["2" + T("배", "x"), { speed: "2" }], ["0.75" + T("배", "x"), { speed: "0.75" }]], 0],
    ["cut", T("구간", "Clip"), [[T("영상 전체", "Whole video"), {}], [T("사이트에서 직접 고르기", "Pick on the site"), { cut: "pick" }]], 0]
  ];
  R.forEach(function (r) { if (extra[r[0]]) r[2].push(extra[r[0]]); });
  return R; }
  var ROWS = makeRows(), pick = {}, host = "chatgpt";
  ROWS.forEach(function (r) { pick[r[0]] = r[3]; });

  function build() {
    document.getElementById("t-title").textContent = T("🎬 ShortsKit — 눌러서 고르기", "🎬 ShortsKit — tap to pick");
    document.getElementById("t-lead").textContent = T("다 고르고 아래 버튼을 누르면 설정된 채로 열려요. 영상만 넣으면 끝.", "Pick, then tap the button — it opens all set. Just add your video.");
    var box = document.getElementById("rows"); box.innerHTML = "";
    ROWS.forEach(function (r) {
      var row = document.createElement("div"); row.className = "row"; row.dataset.k = r[0];
      var q = document.createElement("div"); q.className = "q"; q.textContent = r[1]; row.appendChild(q);
      var o = document.createElement("div"); o.className = "opts";
      r[2].forEach(function (c, i) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = c[0];
        b.addEventListener("click", function () { pick[r[0]] = i; paint(); });
        o.appendChild(b);
      });
      row.appendChild(o); box.appendChild(row);
    });
    paint();
  }
  function url() {
    var p = { tool: "vertical", lang: ko ? "ko" : "en", ai: "1", utm_source: host };
    ROWS.forEach(function (r) {
      if (r[4] && pick[r[4]] === 0) return; // text look only when there is a hook line
      var c = r[2][pick[r[0]]][1]; for (var k in c) p[k] = c[k];
    });
    return "https://shortskit.app/?" + Object.keys(p).map(function (k) { return k + "=" + encodeURIComponent(p[k]); }).join("&");
  }
  function paint() {
    document.querySelectorAll(".row").forEach(function (row) {
      var r = ROWS.filter(function (x) { return x[0] === row.dataset.k; })[0];
      row.hidden = !!(r[4] && pick[r[4]] === 0);
      row.querySelectorAll("button").forEach(function (b, i) { b.classList.toggle("on", i === pick[r[0]]); });
    });
    var u = url(), go = document.getElementById("go");
    go.href = u; go.textContent = T("▶ ShortsKit에서 열기", "▶ Open in ShortsKit");
    document.getElementById("note").innerHTML = T("안 열리면 ", "If it doesn't open, ") + '<a href="' + u + '" target="_blank" rel="noopener">' + T("여기를 눌러 주세요", "tap here") + "</a>";
    size();
  }

  // ---- talk to the chat app (MCP Apps postMessage JSON-RPC; ChatGPT also has window.openai) ----
  var nextId = 1, waits = {};
  function rpc(method, params) {
    var id = nextId++;
    window.parent.postMessage({ jsonrpc: "2.0", id: id, method: method, params: params || {} }, "*");
    return new Promise(function (res) { waits[id] = res; setTimeout(function () { if (waits[id]) { delete waits[id]; res(null); } }, 4000); });
  }
  function note(method, params) { window.parent.postMessage({ jsonrpc: "2.0", method: method, params: params || {} }, "*"); }
  function size() { note("ui/notifications/size-changed", { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }); }
  // the model may pre-fill picks from what the person wrote: { app: "shorts", fit: 2, hook: "…", sound: "off", speed: "2", … }
  function applyInput(a) {
    if (!a || typeof a !== "object") return;
    ROWS.forEach(function (r) {
      var v = a[r[0]]; if (v === undefined || v === null || v === "") return;
      var idx = -1;
      if (typeof v === "number" && r[2][v - 1]) idx = v - 1; // 1-based choice number
      else r[2].forEach(function (c, i) { var s = JSON.stringify(c[1]); if (idx < 0 && (s.indexOf('"' + v + '"') >= 0 || c[0] === v)) idx = i; });
      if (idx < 0 && (r[0] === "hook" || r[0] === "title") && typeof v === "string") { // their own words become a choice
        var params = r[0] === "hook" ? { text: v.slice(0, 80) } : { title: v.slice(0, 80) };
        extra[r[0]] = [v.replace("|", " / ").slice(0, 40), params]; r[2].push(extra[r[0]]); idx = r[2].length - 1;
      }
      if (idx >= 0) pick[r[0]] = idx;
    });
    build();
  }
  window.addEventListener("message", function (e) {
    var m = e.data; if (!m || m.jsonrpc !== "2.0") return;
    if (m.id && waits[m.id]) { var f = waits[m.id]; delete waits[m.id]; f(m.result || null); return; }
    if (m.method === "ui/notifications/tool-input") applyInput(m.params && m.params.arguments);
    if (m.method === "ui/notifications/tool-result") { var sc = m.params && m.params.structuredContent; if (sc && sc.prefill) applyInput(sc.prefill); }
    if (m.method === "ui/notifications/host-context-changed" && m.params && m.params.theme) document.documentElement.className = m.params.theme;
    if (m.method === "ui/resource-teardown" && m.id) window.parent.postMessage({ jsonrpc: "2.0", id: m.id, result: {} }, "*");
  });
  document.getElementById("go").addEventListener("click", function (e) {
    var u = url();
    if (window.openai && typeof window.openai.openExternal === "function") { e.preventDefault(); window.openai.openExternal({ href: u }); return; }
    if (window.parent !== window) { e.preventDefault(); rpc("ui/open-link", { url: u }).then(function (r) { if (!r) window.open(u, "_blank", "noopener"); }); }
  });
  build();
  rpc("ui/initialize", { protocolVersion: "2026-01-26", appInfo: { name: "ShortsKit picker", version: "1.0.0" }, appCapabilities: {} }).then(function (r) {
    if (r && r.hostInfo && /claude/i.test(r.hostInfo.name || "")) host = "claude";
    if (r && r.hostContext) {
      if (r.hostContext.theme) document.documentElement.className = r.hostContext.theme;
      if (r.hostContext.locale) { ko = /^ko/i.test(r.hostContext.locale); ROWS = makeRows(); }
    }
    note("ui/notifications/initialized", {});
    build();
  });
  if (window.openai && window.openai.toolInput) applyInput(window.openai.toolInput);
  else if (window.openai && window.openai.toolOutput && window.openai.toolOutput.prefill) applyInput(window.openai.toolOutput.prefill);
})();
</script></body></html>`;
