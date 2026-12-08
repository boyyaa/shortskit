// App bootstrap: tabs + language
(function () {
  function showTab(name) {
    // Same video in both tabs: whatever was added last shows up in the tab you switch to.
    const f = SharedFile.file;
    if (f) {
      if (name === "extractor" && /^video\//.test(f.type) && Extractor.file() !== f) Extractor.loadFile(f);
      if (name === "safezone" && Vertical.file() !== f) Vertical.loadFile(f);
    }
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  }

  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));

  // Drag & drop: drop a file anywhere on the Caption Check or Screenshot panel.
  const dropTargets = {
    safezone: { load: f => Vertical.loadFile(f), accepts: f => /^(video|image)\//.test(f.type), err: "common.wrongType" },
    extractor: { load: f => Extractor.loadFile(f), accepts: f => /^video\//.test(f.type), err: "ex.wrongType" }
  };
  // Stop the browser from opening a dropped file in place of the site.
  ["dragover", "drop"].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));
  document.querySelectorAll("[data-drop]").forEach(panel => {
    const target = dropTargets[panel.dataset.drop];
    let depth = 0;
    panel.addEventListener("dragenter", e => { e.preventDefault(); depth++; panel.classList.add("dragging"); });
    panel.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; panel.classList.remove("dragging"); } });
    panel.addEventListener("drop", e => {
      e.preventDefault();
      depth = 0;
      panel.classList.remove("dragging");
      const file = e.dataTransfer && e.dataTransfer.files[0];
      if (!file) return;
      if (target.accepts(file)) target.load(file);
      else alertToast(t(target.err));
    });
  });

  function alertToast(msg) {
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(alertToast.timer);
    alertToast.timer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  Vertical.init();
  Extractor.init();

  applyLang(initialLang());
  const fromHash = location.hash.slice(1) === "reframe" ? "safezone" : location.hash.slice(1);
  showTab(["safezone", "extractor"].includes(fromHash) ? fromHash : "safezone");
})();

// Mobile: pinned preview sits right under the sticky header; keep its offset exact.
(() => {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const set = () => document.documentElement.style.setProperty("--top-h", bar.offsetHeight + "px");
  set();
  if (window.ResizeObserver) new ResizeObserver(set).observe(bar); else window.addEventListener("resize", set);
})();

// Mobile: while typing, shrink the pinned preview so the field stays visible above the keyboard.
(() => {
  const small = () => window.matchMedia("(max-width: 820px)").matches;
  const isField = el => el && el.matches && el.matches("input[type=text], input:not([type]), textarea") && el.closest(".controls");
  let timer = null;
  document.addEventListener("focusin", e => {
    if (!small() || !isField(e.target)) return;
    clearTimeout(timer);
    document.body.classList.add("typing");
    const el = e.target;
    // Put the field right under the pinned preview (the keyboard covers the lower half).
    setTimeout(() => {
      const pin = document.querySelector("#panel-safezone .stage-wrap");
      const pinBottom = pin && getComputedStyle(pin).position === "sticky" ? pin.getBoundingClientRect().bottom : (document.querySelector(".topbar").offsetHeight);
      const y = window.scrollY + el.getBoundingClientRect().top - pinBottom - 10;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }, 260);
  });
  document.addEventListener("focusout", e => {
    if (!isField(e.target)) return;
    timer = setTimeout(() => { if (!isField(document.activeElement)) document.body.classList.remove("typing"); }, 150);
  });
})();

// Phones: in-app browsers (KakaoTalk, Instagram…) resize the page every time their toolbars
// slide in or out. Size things from a height measured once, so the pinned preview doesn't jump.
(() => {
  let w = 0;
  const set = () => {
    const vw = window.innerWidth;
    if (vw === w) return; // height-only change = toolbar moving; ignore it
    w = vw;
    document.documentElement.style.setProperty("--vh0", (window.innerHeight / 100) + "px");
  };
  set();
  window.addEventListener("resize", set);
  window.addEventListener("orientationchange", () => { w = 0; setTimeout(set, 300); });
})();

// A tab that comes back from the background keeps the old page. When a newer version is live,
// show one small window with a single button to switch to it (no "close the tab and reopen").
(function () {
  const mine = (document.querySelector('script[src*="js/app.js?v="]') || {}).src || "";
  const cur = (mine.match(/\?v=(\d{12})/) || [])[1];
  if (!cur) return;
  let last = 0, shown = false;
  function offer() {
    if (shown) return; shown = true;
    const busy = (window.SharedFile && SharedFile.file) || document.querySelector("#vz-drop.has-file, #ex-drop.has-file");
    const ko = typeof currentLang === "undefined" || currentLang === "ko";
    const w = document.createElement("div"); w.className = "upd-pop";
    w.innerHTML = `<div class="upd-card"><b>${ko ? "✨ 새 버전이 나왔어요" : "✨ A new version is out"}</b>
      ${busy ? `<span>${ko ? "넣은 영상은 다시 넣어야 해요" : "You'll need to add your video again"}</span>` : ""}
      <button type="button" class="btn primary upd-go">${ko ? "새 버전으로 열기" : "Open the new version"}</button>
      <button type="button" class="upd-later">${ko ? "나중에" : "Later"}</button></div>`;
    document.body.appendChild(w);
    w.querySelector(".upd-go").addEventListener("click", () => location.reload());
    w.querySelector(".upd-later").addEventListener("click", () => w.remove());
  }
  async function check() {
    if (shown || document.visibilityState !== "visible" || Date.now() - last < 30000) return;
    last = Date.now();
    try {
      const html = await (await fetch("/?vcheck=" + Date.now(), { cache: "no-store" })).text();
      const live = (html.match(/js\/app\.js\?v=(\d{12})/) || [])[1];
      if (live && live > cur) offer();
    } catch (e) {}
  }
  document.addEventListener("visibilitychange", check);
  window.addEventListener("pageshow", e => { if (e.persisted) { last = 0; check(); } });
  window.addEventListener("focus", check);
  setInterval(check, 120000);
})();
