// Vertical Check & Convert:
// - 9:16 video/image  → preview under realistic app UI (check only)
// - other aspect      → fit to 9:16 (crop or blurred background), then save as video/PNG
const Vertical = (() => {
  const $ = id => document.getElementById(id);
  let objectUrl = null, fileName = "video", kind = null, img = null, currentFile = null;
  let mode = "crop", platform = "reels", exporting = false, raf = 0;
  let posX = 0.5, posY = 0.5, zoom = 1; // framing chosen by dragging / wheel
  let frameTime = null; // media time of the frame being drawn (from requestVideoFrameCallback)
  const hasRVFC = "requestVideoFrameCallback" in HTMLVideoElement.prototype;

  // ---------- first-line (hook) ideas: proven short-form openers, filled in one tap ----------
  const HOOKS = {
    en: {
      tip: ["Don't scroll past this 👇", "Nobody tells you this…", "Do this in 3 seconds", "Save this for later 📌", "3 things I wish I knew sooner"],
      review: ["Honest review after 30 days", "Is it worth the money? 🤔", "Don't buy this before watching", "I didn't expect this…", "The truth about this 👀"],
      vlog: ["A day in my life ✨", "POV: you finally did it", "Come with me 👉", "Why I love this place", "Little things that made my day"],
      ba: ["Before ➡️ After", "Wait for the end 😱", "Same room, 1 day later", "Glow-up in 30 seconds", "Is this the same place?!"]
    },
    ko: {
      tip: ["이거 모르면 손해 👇", "아무도 안 알려주는 꿀팁", "3초 만에 끝내는 법", "저장해두고 써먹으세요 📌", "진작 알았으면 좋았을 3가지"],
      review: ["30일 써보고 솔직 후기", "이 돈 주고 살 만할까? 🤔", "사기 전에 꼭 보세요", "이건 진짜 예상 못 했다…", "광고 아님, 내돈내산 👀"],
      vlog: ["평범한 하루 브이로그 ✨", "드디어 해냈다", "나랑 같이 가요 👉", "여기 진짜 좋아요", "오늘의 작은 행복"],
      ba: ["비포 ➡️ 애프터", "끝까지 보세요 😱", "같은 방 맞나요?", "30초 만에 변신", "하루 만에 이렇게 바뀜"]
    }
  };
  let hookCat = "tip";
  function renderHooks() {
    const box = $("vz-hooks");
    box.innerHTML = "";
    ((HOOKS[currentLang] || HOOKS.en)[hookCat]).forEach(h => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "hook";
      b.textContent = h;
      b.addEventListener("click", () => { $("vz-text").value = h; preview(); updateSummaries(); });
      box.appendChild(b);
    });
  }

  // ---------- text ----------
  // Positions are fractions of the 9:16 frame. Presets sit where no app's buttons or captions
  // reach (from the measured SAFE_ZONES): below every top bar, above every caption area,
  // and — lower down — clear of the right-hand button columns.
  const TEXT_POS = {
    top:    { cx: 0.5, cy: 0.215, wrap: 0.86 },
    middle: { cx: 0.5, cy: 0.33,  wrap: 0.86 },
    bottom: { cx: 0.5, cy: 0.70,  wrap: 0.62 }
  };
  const TEXT_SIZE = { s: 0.052, m: 0.066, l: 0.085 };
  const textState = { pos: "bottom", style: "outline", size: "m", cx: 0.5, cy: 0.70, wrap: 0.62, font: "base", color: "#ffffff" };
  const EMOJI_FONTS = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji"';
  // Free fonts loaded from jsDelivr (see <head>). scale evens out fonts that look smaller.
  const FONTS = {
    base:    { css: '"Pretendard Variable","Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif', weight: 800, scale: 1 },
    bold:    { css: '"Black Han Sans",sans-serif', weight: 400, scale: 1.05 },
    dohyeon: { css: '"Do Hyeon",sans-serif', weight: 400, scale: 1.08 },
    jua:     { css: '"Jua",sans-serif', weight: 400, scale: 1.05 },
    pen:     { css: '"Nanum Pen Script",cursive', weight: 400, scale: 1.4 }
  };
  const fontString = (fs, key = textState.font) => `${FONTS[key].weight} ${fs}px ${FONTS[key].css},${EMOJI_FONTS}`;
  const loadingFonts = new Set();
  // Canvas can't wait for a web font, so load it and redraw when it arrives.
  function ensureFont(fs, text, key) {
    if (!document.fonts || !document.fonts.check) return;
    const f = fontString(fs, key || textState.font);
    if (document.fonts.check(f, text) || loadingFonts.has(f)) return;
    loadingFonts.add(f);
    document.fonts.load(f, text).then(() => { loadingFonts.delete(f); preview(); }).catch(() => loadingFonts.delete(f));
  }
  const luminance = hex => {
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  };
  const textValue = () => $("vz-text").value.replace(/\s+$/, "");

  function wrapLines(ctx, text, maxW) {
    const out = [];
    text.split("\n").forEach(par => {
      let line = "";
      for (const tok of par.split(/(\s+)/)) {
        if (!tok) continue;
        const test = line + tok;
        if (ctx.measureText(test).width <= maxW || !line.trim()) {
          if (ctx.measureText(test).width <= maxW) { line = test; continue; }
        }
        if (line.trim()) { out.push(line.trim()); line = ""; }
        // a single long token (e.g. Korean without spaces): break by characters
        for (const ch of tok.trimStart()) {
          if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ""; }
          line += ch;
        }
      }
      out.push(line.trim());
    });
    return out.filter((l, i, a) => l || a.length === 1);
  }

  // ---- timed text layers (phones' text editor). The page's single text is the "main" spec. ----
  const layers = []; // { text, color, style, font, size, scale, cx, cy, wrap, start, end }
  let selLayer = null, studioOpen = false;
  function mainSpec() {
    const text = textValue();
    return text ? { ...textState, text, scale: 1, start: 0, end: Infinity, main: true } : null;
  }
  function nowT() { return frameTime != null ? frameTime : (kind === "video" ? (studioOpen && stT != null ? stT : $("vz-video").currentTime) : 0); }
  function layerOn(l, tm) { return kind !== "video" || (tm >= l.start - 1e-3 && tm < l.end); }
  function activeSpecs() {
    const tm = nowT(), out = [];
    const m = mainSpec(); if (m) out.push(m);
    layers.forEach(l => { if (l.text && layerOn(l, tm)) out.push(l); });
    return out;
  }

  // Returns lines, font size and the text block's box in canvas pixels.
  function layoutText(ctx, W, H, S) {
    if (S === undefined) S = mainSpec();
    if (!S || !S.text) return null;
    const text = S.text;
    const fs = Math.round(W * TEXT_SIZE[S.size] * FONTS[S.font].scale * (S.scale || 1));
    ensureFont(fs, text, S.font);
    ctx.font = fontString(fs, S.font);
    const lines = wrapLines(ctx, text, W * S.wrap);
    const lh = fs * 1.28;
    const padX = S.style === "box" ? fs * 0.45 : fs * 0.12;
    const width = Math.max(...lines.map(l => ctx.measureText(l).width)) + padX * 2;
    const height = lines.length * lh + (S.style === "box" ? fs * 0.3 : 0);
    const x = S.cx * W - width / 2, y = S.cy * H - height / 2;
    return { lines, fs, lh, padX, box: { x, y, w: width, h: height } };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); }
    ctx.fill();
  }

  function drawText(ctx, W, H) { activeSpecs().forEach(S => drawTextSpec(ctx, W, H, S)); }
  function drawTextSpec(ctx, W, H, S) {
    const L = layoutText(ctx, W, H, S);
    if (!L) return;
    const { lines, fs, lh } = L;
    ctx.save();
    ctx.font = fontString(fs, S.font);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const cx = S.cx * W;
    const top = L.box.y + (S.style === "box" ? fs * 0.15 : 0);
    const color = S.color;
    const dark = luminance(color) < 0.35;
    lines.forEach((line, i) => {
      const y = top + lh * i + lh / 2;
      if (S.style === "box") {
        const w = ctx.measureText(line).width + fs * 0.9;
        ctx.fillStyle = color;
        roundRect(ctx, cx - w / 2, y - lh / 2 - fs * 0.04, w, lh + fs * 0.08, fs * 0.28);
        ctx.fillStyle = luminance(color) > 0.6 ? "#111" : "#fff";
        ctx.fillText(line, cx, y + fs * 0.03);
      } else if (S.style === "shadow") {
        ctx.shadowColor = dark ? "rgba(255,255,255,.75)" : "rgba(0,0,0,.75)";
        ctx.shadowBlur = fs * 0.35;
        ctx.shadowOffsetY = fs * 0.06;
        ctx.fillStyle = color;
        ctx.fillText(line, cx, y);
        ctx.shadowColor = "transparent";
      } else {
        ctx.strokeStyle = dark ? "rgba(255,255,255,.95)" : "rgba(0,0,0,.92)";
        ctx.lineWidth = fs * 0.17;
        ctx.strokeText(line, cx, y);
        ctx.fillStyle = color;
        ctx.fillText(line, cx, y);
      }
    });
    ctx.restore();
  }

  // ---------- ranking (TOP N) ----------
  // Rows sit left of every app's button column and above every caption area (SAFE_ZONES):
  // x 6%..80%, rows end before 70% of the height.
  const rankState = { at: 0, gap: 2, from: "low", pos: "middle" }; // from: "low" = 5th first, "high" = 1st first
  const RANK_TOP = { top: 0.17, middle: 0.29 };
  const rankItems = () => $("rk-items").value.split("\n").map(x => x.trim()).filter(Boolean).slice(0, 7);
  const rankTitle = () => $("rk-title").value.trim();
  const RANK_COLORS = ["#FFD54A", "#DDE3EC", "#E8A56F"];
  // When does each rank appear? Returns seconds (source-video time) per index (0 = 1st).
  function rankTimes(n) {
    return Array.from({ length: n }, (_, i) => rankState.at + (rankState.from === "low" ? (n - 1 - i) : i) * rankState.gap);
  }
  function rankNow() {
    if (kind !== "video") return Infinity;
    const v = $("vz-video");
    // While editing (section open, paused) show everything so the layout is visible.
    if (!exporting && v.paused && $("sec-rank") && $("sec-rank").open) return Infinity;
    return frameTime != null ? frameTime : v.currentTime;
  }
  function rankLayout(W, H) {
    const items = rankItems();
    if (!items.length) return null;
    const n = items.length, title = rankTitle();
    const x = W * 0.06, w = W * 0.74;
    const maxBottom = H * 0.70;
    let top = H * RANK_TOP[rankState.pos];
    const titleH = title ? H * 0.06 : 0;
    const rowH = Math.min(H * 0.072, (maxBottom - top - titleH) / n);
    return { items, n, title, x, w, top, titleH, rowH, gap: rowH * 0.16 };
  }
  function fitFont(ctx, text, fs, maxW, key) {
    ctx.font = fontString(fs, key);
    const tw = ctx.measureText(text).width;
    if (tw > maxW) { fs = Math.max(10, fs * maxW / tw); ctx.font = fontString(fs, key); }
    return fs;
  }
  function drawRank(ctx, W, H) {
    const L = rankLayout(W, H);
    if (!L) return;
    const now = rankNow();
    const times = rankTimes(L.n);
    const first = Math.min(...times);
    if (now < first - 0.0001) return; // nothing before the chosen start
    const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    ctx.save();
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    const boardIn = ease((now - first) / 0.35);
    ctx.globalAlpha = boardIn;
    let y = L.top;
    if (L.title) {
      const fs = fitFont(ctx, L.title, L.titleH * 0.62, L.w, textState.font);
      ensureFont(fs, L.title);
      ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(0,0,0,.9)"; ctx.lineWidth = fs * 0.18;
      ctx.strokeText(L.title, L.x, y + L.titleH / 2);
      ctx.fillStyle = "#fff"; ctx.fillText(L.title, L.x, y + L.titleH / 2);
      y += L.titleH;
    }
    for (let i = 0; i < L.n; i++) {
      const rowY = y + i * L.rowH, h = L.rowH - L.gap, cy = rowY + h / 2;
      const shown = now >= times[i];
      const k = shown ? ease((now - times[i]) / 0.4) : 0;
      // row background
      ctx.globalAlpha = boardIn;
      ctx.fillStyle = "rgba(0,0,0,.45)";
      roundRect(ctx, L.x, rowY, L.w, h, h * 0.28);
      // rank badge
      const bw = h * 1.55;
      ctx.fillStyle = RANK_COLORS[i] || "#7c5cff";
      roundRect(ctx, L.x, rowY, bw, h, h * 0.28);
      const badge = currentLang === "ko" ? `${i + 1}위` : `#${i + 1}`;
      const bfs = fitFont(ctx, badge, h * 0.5, bw * 0.84, "base");
      ctx.textAlign = "center";
      ctx.fillStyle = i < 3 ? "#1a1a1a" : "#fff";
      ctx.fillText(badge, L.x + bw / 2, cy + bfs * 0.04);
      // label: "???" until its moment, then slides in
      const lx = L.x + bw + h * 0.35, maxW = L.w - bw - h * 0.6;
      ctx.textAlign = "left";
      if (!shown || k < 1) {
        ctx.globalAlpha = boardIn * (1 - k) * 0.55;
        fitFont(ctx, "???", h * 0.5, maxW, "base");
        ctx.fillStyle = "#fff"; ctx.fillText("???", lx, cy);
      }
      if (shown) {
        const label = L.items[i];
        const fs = fitFont(ctx, label, h * 0.5 * FONTS[textState.font].scale, maxW, textState.font);
        ensureFont(fs, label);
        ctx.globalAlpha = boardIn * k;
        const off = (1 - k) * W * 0.05;
        ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.lineWidth = fs * 0.14;
        ctx.strokeText(label, lx + off, cy);
        ctx.fillStyle = textState.color === "#111111" ? "#fff" : textState.color;
        ctx.fillText(label, lx + off, cy);
      }
    }
    ctx.restore();
  }
  function fmtClock(s) { s = Math.max(0, s); return Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0"); }
  function updateRankUI() {
    const has = rankItems().length > 0;
    const isVideo = kind === "video";
    $("rk-when").hidden = !isVideo;
    $("rk-at-label").textContent = tf("rk.atLabel", { t: fmtClock(rankState.at) });
    const n = rankItems().length;
    $("sum-rank").textContent = has ? `TOP ${n}` + (isVideo ? ` · ${fmtClock(rankState.at)}` : "") : t("sum.none");
    renderRankMarks();
  }
  // Small marks on the trim timeline where each rank appears.
  function renderRankMarks() {
    const box = $("tl-marks"); if (!box) return;
    const v = $("vz-video");
    box.innerHTML = "";
    if (kind !== "video" || !v.duration) return;
    const add = (tm, text, cls) => {
      if (tm > v.duration) return;
      const m = document.createElement("i");
      m.style.left = (tm / v.duration * 100) + "%"; m.textContent = text; if (cls) m.className = cls;
      box.appendChild(m);
    };
    const n = rankItems().length;
    rankTimes(n).forEach((tm, i) => add(tm, i + 1));
    const cn = chartItems().length;
    chartTimes(cn).forEach((tm, i) => add(tm, "📊" + (i + 1), "ch-mark"));
  }
  function bindRank() {
    $("rk-items").addEventListener("input", () => { updateRankUI(); preview(); });
    $("rk-title").addEventListener("input", () => { updateRankUI(); preview(); });
    $("rk-set-at").addEventListener("click", () => {
      rankState.at = Math.round($("vz-video").currentTime * 10) / 10;
      updateRankUI(); preview();
      const lab = $("rk-at-label"); lab.classList.remove("flash"); void lab.offsetWidth; lab.classList.add("flash");
    });
    const seg = (id, key, attr, cast = x => x) => document.querySelectorAll(`#${id} .seg-btn`).forEach(b => b.addEventListener("click", () => {
      rankState[key] = cast(b.dataset[attr]);
      document.querySelectorAll(`#${id} .seg-btn`).forEach(x => x.classList.toggle("active", x === b));
      updateRankUI(); preview();
    }));
    seg("rk-gap", "gap", "gap", Number);
    seg("rk-from", "from", "from");
    seg("rk-pos", "pos", "pos");
    $("sec-rank").addEventListener("toggle", () => preview());
    updateRankUI();
  }

  // ---------- bar chart on the video: each bar appears at a moment the user picks ----------
  const chartState = { pos: "top", times: [] }; // times[i] = seconds for bar i (null = not set yet)
  const CHART_TOP = { top: 0.17, middle: 0.29 };
  function chartItems() {
    return $("ch-items").value.split("\n").map(l => l.trim()).filter(Boolean).slice(0, 7).map(line => {
      const m = line.match(/^(.*?)[\s:=]+([-\d.,]+\s*[kmbKMB조억만천백십]*[^\s\d]*)$/);
      const label = m ? m[1].trim() : line, shown = m ? m[2].trim() : "";
      const num = m ? parseSmartNumber(shown.replace(/[^\d.,kmbKMB조억만천백십-]+$/, "")) : NaN;
      return { label, shown, value: isFinite(num) ? num : 0 };
    });
  }
  const chartTitle = () => $("ch-title").value.trim();
  // Missing times follow the last set one, 2 s apart.
  function chartTimes(n) {
    const out = []; let last = null;
    for (let i = 0; i < n; i++) {
      const t0 = chartState.times[i];
      const t = t0 != null ? t0 : (last == null ? 0 : last + 2);
      out.push(t); last = t;
    }
    return out;
  }
  function chartNow() {
    if (kind !== "video") return Infinity;
    const v = $("vz-video");
    if (!exporting && v.paused && $("sec-chart") && $("sec-chart").open) return Infinity;
    return frameTime != null ? frameTime : v.currentTime;
  }
  function drawChart(ctx, W, H) {
    const items = chartItems(); if (!items.length) return;
    const n = items.length, times = chartTimes(n), now = chartNow();
    const first = Math.min(...times);
    if (now < first - 0.0001) return;
    const ease = t => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
    const x = W * 0.06, w = W * 0.74, title = chartTitle();
    let y = H * CHART_TOP[chartState.pos];
    const titleH = title ? H * 0.055 : 0;
    const rowH = Math.min(H * 0.062, (H * 0.70 - y - titleH) / n);
    const max = Math.max(...items.map(it => it.value), 1e-9);
    ctx.save(); ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const boardIn = ease((now - first) / 0.35);
    ctx.globalAlpha = boardIn;
    ctx.fillStyle = "rgba(0,0,0,.42)";
    roundRect(ctx, x - W * 0.02, y - H * 0.01, w + W * 0.04, titleH + rowH * n + H * 0.012, W * 0.03);
    if (title) {
      const fs = fitFont(ctx, title, titleH * 0.6, w, textState.font); ensureFont(fs, title);
      ctx.textAlign = "left"; ctx.strokeStyle = "rgba(0,0,0,.9)"; ctx.lineWidth = fs * 0.16;
      ctx.strokeText(title, x, y + titleH / 2); ctx.fillStyle = "#fff"; ctx.fillText(title, x, y + titleH / 2);
      y += titleH;
    }
    const labelW = w * 0.3, barX = x + labelW + w * 0.03, barMax = w - labelW - w * 0.03;
    const accent = textState.color === "#111111" || textState.color === "#ffffff" ? "#FFD54A" : textState.color;
    items.forEach((it, i) => {
      const cy = y + rowH * i + rowH / 2, h = rowH * 0.58;
      const k = now >= times[i] ? ease((now - times[i]) / 0.7) : 0;
      ctx.globalAlpha = boardIn * (k > 0 ? 1 : 0.35);
      const lfs = fitFont(ctx, it.label, h * 0.78 * FONTS[textState.font].scale, labelW, textState.font); ensureFont(lfs, it.label);
      ctx.textAlign = "left"; ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.lineWidth = lfs * 0.14;
      ctx.strokeText(it.label, x, cy); ctx.fillStyle = "#fff"; ctx.fillText(it.label, x, cy);
      ctx.globalAlpha = boardIn * 0.25; ctx.fillStyle = "#fff";
      roundRect(ctx, barX, cy - h / 2, barMax, h, h * 0.3);
      if (k > 0) {
        ctx.globalAlpha = boardIn;
        const bw = Math.max(h * 0.6, barMax * Math.max(0, it.value) / max * k);
        ctx.fillStyle = accent; roundRect(ctx, barX, cy - h / 2, bw, h, h * 0.3);
        const label = it.shown || "";
        if (label) {
          const vfs = fitFont(ctx, label, h * 0.62, barMax * 0.45, "base");
          const tw = ctx.measureText(label).width, inside = bw > tw + h;
          ctx.textAlign = inside ? "right" : "left";
          ctx.globalAlpha = boardIn * Math.min(1, k * 1.5);
          ctx.fillStyle = inside ? (luminance(accent) > 0.6 ? "#111" : "#fff") : "#fff";
          if (!inside) { ctx.strokeStyle = "rgba(0,0,0,.85)"; ctx.lineWidth = vfs * 0.14; ctx.strokeText(label, barX + bw + h * 0.25, cy); }
          ctx.fillText(label, inside ? barX + bw - h * 0.3 : barX + bw + h * 0.25, cy);
        }
      }
    });
    ctx.restore();
  }
  function updateChartUI() {
    const items = chartItems(), isVideo = kind === "video";
    chartState.times.length = Math.max(chartState.times.length, items.length);
    const times = chartTimes(items.length);
    const list = $("ch-times"); list.innerHTML = "";
    items.forEach((it, i) => {
      const li = document.createElement("li");
      const set = chartState.times[i] != null;
      li.innerHTML = `<span class="ch-no">${i + 1}</span><span class="ch-lab"></span>` +
        (isVideo ? `<span class="ch-t${set ? "" : " auto"}">${fmtClock(times[i])}</span><button type="button" class="ch-set"></button>` : "");
      li.querySelector(".ch-lab").textContent = it.label + (it.shown ? " · " + it.shown : "");
      if (isVideo) {
        const b = li.querySelector(".ch-set"); b.textContent = t("ch.setHere");
        b.addEventListener("click", () => {
          chartState.times[i] = Math.round($("vz-video").currentTime * 10) / 10;
          updateChartUI(); preview();
        });
      }
      list.appendChild(li);
    });
    $("ch-times-hint").hidden = !isVideo || !items.length;
    $("sum-chart").textContent = items.length ? tf("ch.sum", { n: items.length }) : t("sum.none");
    renderRankMarks();
  }
  function bindChart() {
    $("ch-items").addEventListener("input", () => { updateChartUI(); preview(); });
    $("ch-title").addEventListener("input", () => preview());
    document.querySelectorAll("#ch-pos .seg-btn").forEach(b => b.addEventListener("click", () => {
      chartState.pos = b.dataset.pos;
      document.querySelectorAll("#ch-pos .seg-btn").forEach(x => x.classList.toggle("active", x === b));
      preview();
    }));
    $("ch-reset").addEventListener("click", () => { chartState.times = []; updateChartUI(); preview(); });
    $("sec-chart").addEventListener("toggle", () => preview());
    document.addEventListener("langchange", updateChartUI);
    updateChartUI();
  }

  // Which apps would cover the text block? Uses the measured zones of every app.
  function coveringApps(b) {
    const names = { reels: "p.reels", story: "p.story", shorts: "p.shorts", tiktok: "p.tiktok" };
    return Object.keys(names).filter(app => SAFE_ZONES[app].some(z => {
      const zx = z.x / 100, zy = z.y / 100, zw = z.w / 100, zh = z.h / 100;
      return b.x < zx + zw && b.x + b.w > zx && b.y < zy + zh && b.y + b.h > zy;
    })).map(app => t(names[app]));
  }

  function updateTextBox() {
    const el = $("vz-textbox"), warn = $("vz-text-warn");
    const c = $("vz-canvas");
    const spec = studioOpen ? (studioMode === "text" && selLayer && selLayer.text && layerOn(selLayer, nowT()) ? selLayer : null) : undefined;
    const L = kind && spec !== null ? layoutText(c.getContext("2d"), c.width, c.height, spec) : null;
    if (studioOpen && studioMode === "text") placeDel(L && !exporting ? { x: L.box.x / c.width, y: L.box.y / c.height, w: L.box.w / c.width, h: L.box.h / c.height } : null);
    if (!L || exporting) { el.hidden = true; warn.hidden = true; return; }
    const b = { x: L.box.x / c.width, y: L.box.y / c.height, w: L.box.w / c.width, h: L.box.h / c.height };
    Object.assign(el.style, { left: b.x * 100 + "%", top: b.y * 100 + "%", width: b.w * 100 + "%", height: b.h * 100 + "%" });
    const apps = coveringApps(b);
    el.classList.toggle("bad", apps.length > 0);
    el.hidden = false;
    warn.hidden = false;
    warn.className = "text-warn " + (apps.length ? "bad" : "ok");
    warn.textContent = apps.length ? tf("tx.covered", { apps: apps.join("·") }) : t("tx.safe");
  }

  function hitText(nx, ny) {
    const c = $("vz-canvas");
    const L = layoutText(c.getContext("2d"), c.width, c.height);
    if (!L) return false;
    const m = 0.02; // a little slack around the text
    return nx > L.box.x / c.width - m && nx < (L.box.x + L.box.w) / c.width + m &&
           ny > L.box.y / c.height - m && ny < (L.box.y + L.box.h) / c.height + m;
  }

  function hitLayer(nx, ny) {
    const c = $("vz-canvas"), ctx = c.getContext("2d"), tm = nowT();
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i]; if (!l.text || !layerOn(l, tm)) continue;
      const L = layoutText(ctx, c.width, c.height, l); if (!L) continue;
      const m = 0.02;
      if (nx > L.box.x / c.width - m && nx < (L.box.x + L.box.w) / c.width + m && ny > L.box.y / c.height - m && ny < (L.box.y + L.box.h) / c.height + m) return l;
    }
    return null;
  }

  function setTextPos(p) {
    Object.assign(textState, { pos: p }, TEXT_POS[p]);
    document.querySelectorAll("#vz-text-pos .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.pos === p));
    preview();
  }
  let audioCtx = null, audioDest = null, audioSource = null, audioGain = null;
  // Original sound: 1 = as is, 0.3 = quieter, 0 = off. Applies to the preview and to the saved video.
  let soundLevel = 1;

  const media = () => (kind === "image" ? img : $("vz-video"));
  const dims = () => {
    const m = media();
    if (!m) return [0, 0];
    return kind === "image" ? [m.naturalWidth, m.naturalHeight] : [m.videoWidth, m.videoHeight];
  };
  const isVertical = () => { const [w, h] = dims(); return w && h && Math.abs(w / h - 9 / 16) < 0.02; };
  // Taller than 9:16 (phone screen recordings are about 9:19.5): only the top and bottom get cut.
  const isTall = () => { const [w, h] = dims(); return w && h && w / h < 9 / 16 - 0.02; };

  // ---------- drawing ----------
  // Background blur without ctx.filter (iPhone Safari ignores it): shrink the frame step by step
  // to a tiny size, then let smooth upscaling spread it out. Darkened so the real picture stands out.
  const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; return [c, x]; };
  const [bgA, bgActx] = mk(144, 256), [bgB, bgBctx] = mk(36, 64), [bgC, bgCctx] = mk(9, 16), [bgD, bgDctx] = mk(36, 64);
  function blurredBackground(ctx, m, vw, vh, W, H) {
    const sb = Math.max(144 / vw, 256 / vh);
    bgActx.drawImage(m, (144 - vw * sb) / 2, (256 - vh * sb) / 2, vw * sb, vh * sb);
    bgBctx.drawImage(bgA, 0, 0, 36, 64);
    bgCctx.drawImage(bgB, 0, 0, 9, 16);
    bgDctx.drawImage(bgC, 0, 0, 36, 64);       // smooth back up in two steps (no blocky look)
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bgD, -W * 0.06, -H * 0.06, W * 1.12, H * 1.12); // overscan hides soft edges
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }

  // ---------- filling empty space around a smaller picture ----------
  let fillStyle = "soft"; // "soft" | "color" | "blur" | "solid"
  let fillSolid = "#111111";
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 16; sampleCanvas.height = 16;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  let edgeColors = null; // smoothed between frames to avoid flicker

  // Average colour of the picture's top / bottom / left / right edges.
  function sampleEdges(m) {
    sampleCtx.drawImage(m, 0, 0, 16, 16);
    const d = sampleCtx.getImageData(0, 0, 16, 16).data;
    const avg = (pick) => {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (pick(x, y)) {
        const i = (y * 16 + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
      return [r / n, g / n, b / n];
    };
    const next = { top: avg((x, y) => y < 2), bottom: avg((x, y) => y > 13), left: avg((x) => x < 2), right: avg((x) => x > 13) };
    if (!edgeColors) edgeColors = next;
    else for (const k in next) edgeColors[k] = edgeColors[k].map((v, i) => v + (next[k][i] - v) * 0.2);
    return edgeColors;
  }
  const rgb = c => `rgb(${c.map(Math.round).join(",")})`;

  function colorBackground(ctx, m, W, H, dx, dy, dw, dh) {
    const e = sampleEdges(m);
    const vertGap = dh < H - 0.5, horizGap = dw < W - 0.5;
    if (vertGap || !horizGap) {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      const a = Math.min(1, Math.max(0, dy / H)), b = Math.min(1, Math.max(0, (dy + dh) / H));
      g.addColorStop(0, rgb(e.top)); g.addColorStop(a, rgb(e.top));
      g.addColorStop(b, rgb(e.bottom)); g.addColorStop(1, rgb(e.bottom));
      ctx.fillStyle = g;
    } else {
      const g = ctx.createLinearGradient(0, 0, W, 0);
      const a = Math.min(1, Math.max(0, dx / W)), b = Math.min(1, Math.max(0, (dx + dw) / W));
      g.addColorStop(0, rgb(e.left)); g.addColorStop(a, rgb(e.left));
      g.addColorStop(b, rgb(e.right)); g.addColorStop(1, rgb(e.right));
      ctx.fillStyle = g;
    }
    ctx.fillRect(0, 0, W, H);
  }

  // Draw the picture with its inner edges faded out, so it melts into the background.
  const featherCanvas = document.createElement("canvas");
  const featherCtx = featherCanvas.getContext("2d");
  function drawFeathered(ctx, m, W, H, dx, dy, dw, dh) {
    const ix = Math.max(0, dx), iy = Math.max(0, dy);
    const iw = Math.round(Math.min(W, dx + dw) - ix), ih = Math.round(Math.min(H, dy + dh) - iy);
    if (iw <= 0 || ih <= 0) return;
    if (featherCanvas.width !== iw || featherCanvas.height !== ih) { featherCanvas.width = iw; featherCanvas.height = ih; }
    const f = featherCtx;
    f.globalCompositeOperation = "source-over";
    f.clearRect(0, 0, iw, ih);
    f.drawImage(m, dx - ix, dy - iy, dw, dh);
    f.globalCompositeOperation = "destination-in";
    const size = Math.max(6, Math.min(iw, ih) * 0.06);
    const fade = (x0, y0, x1, y1) => {
      const g = f.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,1)");
      f.fillStyle = g; f.fillRect(0, 0, iw, ih);
    };
    // Only fade edges that sit inside the frame; edges cut by the frame stay sharp.
    if (dy > 0.5) fade(0, 0, 0, size);
    if (dy + dh < H - 0.5) fade(0, ih, 0, ih - size);
    if (dx > 0.5) fade(0, 0, size, 0);
    if (dx + dw < W - 0.5) fade(iw, 0, iw - size, 0);
    f.globalCompositeOperation = "source-over";
    ctx.drawImage(featherCanvas, ix, iy);
  }

  function drawPicture(ctx, m, vw, vh, W, H, dx, dy, dw, dh) {
    const gap = dw < W - 0.5 || dh < H - 0.5;
    if (!gap) { ctx.drawImage(m, dx, dy, dw, dh); return; }
    if (fillStyle === "solid") { ctx.fillStyle = fillSolid; ctx.fillRect(0, 0, W, H); ctx.drawImage(m, dx, dy, dw, dh); return; }
    if (fillStyle === "color") colorBackground(ctx, m, W, H, dx, dy, dw, dh);
    else blurredBackground(ctx, m, vw, vh, W, H);
    if (fillStyle === "blur") ctx.drawImage(m, dx, dy, dw, dh);
    else drawFeathered(ctx, m, W, H, dx, dy, dw, dh);
  }

  function drawFrame(ctx, W, H) {
    const m = media();
    const [vw, vh] = dims();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (!vw || !vh) return;
    const z = zoom;
    if (isVertical() || mode === "crop") {
      const s = Math.max(W / vw, H / vh) * z;
      const dw = vw * s, dh = vh * s;
      const tx = trackPosX(W, dw);
      drawPicture(ctx, m, vw, vh, W, H, (W - dw) * (tx != null ? tx : posX), (H - dh) * posY, dw, dh);
    } else {
      const s = Math.min(W / vw, H / vh) * z;
      const dw = vw * s, dh = vh * s;
      const px = Math.abs(dw - W) > 0.5 ? posX : 0.5, py = Math.abs(dh - H) > 0.5 ? posY : 0.5;
      drawPicture(ctx, m, vw, vh, W, H, (W - dw) * px, (H - dh) * py, dw, dh);
    }
    drawMosaics(ctx, W, H);
    drawRank(ctx, W, H);
    drawChart(ctx, W, H);
    drawText(ctx, W, H);
  }
  // Where the picture sits on the canvas: [x, y, w, h].
  function pictureRect(W, H) {
    const [vw, vh] = dims(); if (!vw || !vh) return [0, 0, W, H];
    if (isVertical() || mode === "crop") {
      const sc = Math.max(W / vw, H / vh) * zoom, dw = vw * sc, dh = vh * sc;
      const tx = trackPosX(W, dw);
      return [(W - dw) * (tx != null ? tx : posX), (H - dh) * posY, dw, dh];
    }
    const sc = Math.min(W / vw, H / vh) * zoom, dw = vw * sc, dh = vh * sc;
    const px = Math.abs(dw - W) > 0.5 ? posX : 0.5, py = Math.abs(dh - H) > 0.5 ? posY : 0.5;
    return [(W - dw) * px, (H - dh) * py, dw, dh];
  }
  // ---- 🟦 mosaic boxes: { x, y, w, h (fractions of the frame), start, end } ----
  const mosaics = [];
  const mzCanvas = document.createElement("canvas");
  function drawMosaics(ctx, W, H) {
    if (!mosaics.length) return;
    const tm = nowT();
    mosaics.forEach(m => {
      if (kind === "video" && !(tm >= m.start - 1e-3 && tm < m.end)) return;
      const x = Math.round(m.x * W), y = Math.round(m.y * H), w = Math.max(2, Math.round(m.w * W)), h = Math.max(2, Math.round(m.h * H));
      const cell = Math.max(6, Math.round(W / 36)); // big enough that faces and plates can't be read
      const sw = Math.max(1, Math.round(w / cell)), sh = Math.max(1, Math.round(h / cell));
      mzCanvas.width = sw; mzCanvas.height = sh;
      const g = mzCanvas.getContext("2d");
      g.imageSmoothingEnabled = true;
      g.drawImage(ctx.canvas, x, y, w, h, 0, 0, sw, sh);
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mzCanvas, 0, 0, sw, sh, x, y, w, h);
      ctx.restore();
    });
  }
  // 🗑 next to the selected caption / mosaic box (editor screens)
  function placeDel(b) {
    const el = $("tx-del"); if (!el) return;
    if (!b || !studioOpen || exporting) { el.hidden = true; return; }
    el.hidden = false;
    el.style.left = Math.min(92, (b.x + b.w) * 100) + "%";
    el.style.top = Math.max(0, b.y * 100) + "%";
  }
  function updateMzBox() {
    const el = $("mz-box"); if (!el) return;
    const m = studioOpen && studioMode === "blur" ? selLayer : null;
    if (!m || exporting || (kind === "video" && !(nowT() >= m.start - 1e-3 && nowT() < m.end))) { el.hidden = true; if (studioMode === "blur" || !studioOpen) placeDel(null); return; }
    el.hidden = false;
    Object.assign(el.style, { left: m.x * 100 + "%", top: m.y * 100 + "%", width: m.w * 100 + "%", height: m.h * 100 + "%" });
    placeDel(m);
  }
  function preview() { const c = $("vz-canvas"); drawFrame(c.getContext("2d"), c.width, c.height); updateTextBox(); updateFillHint(); updateMzBox(); }
  // Phones: when the picture is smaller than the frame, say (once) that the empty part can be recoloured.
  let fillHintDone = false;
  function updateFillHint() {
    const h = $("vz-fill-hint"); if (!h) return;
    const c = $("vz-canvas"), W = c.width, H = c.height;
    if (fillHintDone || exporting || !kind || !window.matchMedia("(max-width: 820px)").matches) { h.hidden = true; return; }
    const [dx, dy, dw, dh] = pictureRect(W, H);
    const top = dy, bottom = H - dy - dh;
    const band = Math.max(top, bottom);
    if (band < H * 0.08) { h.hidden = true; return; }
    h.hidden = false;
    // prefer the top (the bottom has the app caption) — unless a title sits up there
    const useTop = titleLayers().length || $("vz-text").value.trim() && textState.pos === "top" ? false : top >= bottom * 0.8;
    if (!useTop && bottom < H * 0.08) { h.hidden = true; return; }
    const cy = useTop ? top / 2 : dy + dh + bottom / 2;
    h.style.top = (cy / H * 100) + "%";
  }
  function loop() {
    preview(); updatePlayer();
    const v = $("vz-video");
    if (!v.paused && !v.ended) raf = requestAnimationFrame(loop);
  }
  // Draw exactly once per new video frame, using that frame's own timestamp → no judder.
  function frameLoop(now, meta) {
    const v = $("vz-video");
    if (exporting) return;
    frameTime = meta.mediaTime;
    preview(); updatePlayer(); keepInRange();
    if (!v.paused && !v.ended) v.requestVideoFrameCallback(frameLoop);
    else frameTime = null;
  }

  // ---------- drag to reposition, wheel / pinch to zoom ----------
  const canFrame = () => kind && !exporting;
  function drawnSize(W, H) {
    const [vw, vh] = dims();
    const s = (mode === "crop" || isVertical() ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh)) * zoom;
    return [vw * s, vh * s];
  }
  // Smallest zoom: in "fill" mode, far enough out to see the whole original frame
  // (e.g. ~32% for a 16:9 video); never more restrictive than 50%.
  function minZoom() {
    const [vw, vh] = dims();
    if (!vw || !vh) return 0.5;
    const c = $("vz-canvas"), W = c.width, H = c.height;
    if (mode === "crop" || isVertical()) {
      const ratio = Math.min(W / vw, H / vh) / Math.max(W / vw, H / vh);
      return Math.min(0.5, ratio);
    }
    return 0.5;
  }
  // Whole original frame visible. A 9:16 video already is at 100%.
  function fitWhole() {
    posX = posY = 0.5;
    const [vw, vh] = dims();
    if (!vw || !vh) return;
    const c = $("vz-canvas"), W = c.width, H = c.height;
    if (mode === "crop" || isVertical()) setZoom(Math.min(W / vw, H / vh) / Math.max(W / vw, H / vh));
    else setZoom(1);
  }
  function setZoom(z) {
    zoom = Math.min(3, Math.max(minZoom() - 1e-6, z));
    if (document.activeElement !== $("vz-zoom-label")) $("vz-zoom-label").value = Math.round(zoom * 100);
    preview();
    updateSummaries();
    updateFillAff();
  }
  // Type the size as a number (e.g. 120 = 120%). Applied on Enter or when the field loses focus.
  function bindZoomInput() {
    const f = $("vz-zoom-label");
    const apply = () => { const n = parseFloat(f.value); if (isFinite(n) && n > 0) setZoom(n / 100); f.value = Math.round(zoom * 100); };
    f.addEventListener("change", apply);
    f.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); f.blur(); } });
    f.addEventListener("focus", () => f.select());
  }
  // Editor screens: look closer at the preview (view only — the saved video is not affected).
  const viewZ = { s: 1, x: 0, y: 0 };
  function applyViewZ() {
    const st = $("vz-stage");
    if (!studioOpen || viewZ.s <= 1.001) { viewZ.s = 1; viewZ.x = viewZ.y = 0; st.style.transform = ""; return; }
    const w = st.offsetWidth, h = st.offsetHeight, mx = (viewZ.s - 1) * w / 2, my = (viewZ.s - 1) * h / 2;
    viewZ.x = Math.max(-mx, Math.min(mx, viewZ.x)); viewZ.y = Math.max(-my, Math.min(my, viewZ.y));
    st.style.transform = `translate(${viewZ.x}px, ${viewZ.y}px) scale(${viewZ.s})`;
  }
  function resetViewZ() { viewZ.s = 1; applyViewZ(); }
  function bindFraming() {
    const stage = $("vz-stage"), c = $("vz-canvas");
    const pointers = new Map();
    let start = null, pinch0 = 0, zoom0 = 1;
    stage.addEventListener("pointerdown", e => {
      if (!canFrame() || e.target.closest("button, label")) return; // let buttons on the preview (✕) work
      $("vz-bubble").hidden = true;
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1 && studioOpen) {
        const r = c.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width, ny = (e.clientY - r.top) / r.height;
        const l = studioMode === "text" ? hitLayer(nx, ny) : null;
        if (l) selectLayer(l, false);
        start = { x: e.clientX, y: e.clientY, layer: l, cx: l ? l.cx : 0, cy: l ? l.cy : 0, vx: viewZ.x, vy: viewZ.y };
        if (studioMode === "blur") { // grab a mosaic box: the corner square resizes, the rest moves
          const tm = nowT();
          const on = m => (kind !== "video" || (tm >= m.start - 1e-3 && tm < m.end));
          const slack = 0.03;
          const m = [selLayer, ...mosaics].find(q => q && mosaics.includes(q) && on(q) && nx > q.x - slack && nx < q.x + q.w + slack && ny > q.y - slack && ny < q.y + q.h + slack);
          if (m) {
            if (m !== selLayer) selectLayer(m, false);
            const nearCorner = nx > m.x + m.w - 0.09 && ny > m.y + m.h - 0.06;
            Object.assign(start, { mz: m, mzMode: nearCorner ? "size" : "move", mx0: m.x, my0: m.y, mw0: m.w, mh0: m.h });
          }
        }
      } else if (pointers.size === 1) {
        const r = c.getBoundingClientRect();
        const onText = hitText((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
        start = { x: e.clientX, y: e.clientY, px: posX, py: posY, text: onText, cx: textState.cx, cy: textState.cy };
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = zoom;
        if (studioOpen) {
          // two fingers on the selected caption = resize it; anywhere else = look closer
          const r = c.getBoundingClientRect(), mxn = ((a.x + b.x) / 2 - r.left) / r.width, myn = ((a.y + b.y) / 2 - r.top) / r.height;
          const onSel = studioMode === "text" && selLayer && hitLayer(mxn, myn) === selLayer;
          const onMz = studioMode === "blur" && selLayer && mosaics.includes(selLayer) && mxn > selLayer.x - 0.05 && mxn < selLayer.x + selLayer.w + 0.05 && myn > selLayer.y - 0.05 && myn < selLayer.y + selLayer.h + 0.05;
          start = { pinchText: onSel, pinchMz: onMz ? { ...selLayer } : null, s0: onSel ? (selLayer.scale || 1) : viewZ.s, vx: viewZ.x, vy: viewZ.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        }
      }
      stage.classList.add("dragging-frame");
    });
    stage.addEventListener("pointermove", e => {
      if (!pointers.has(e.pointerId) || !canFrame()) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const k2 = Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1);
        if (studioOpen) {
          if (!start) return;
          if (start.pinchMz) {
            const m = selLayer, o0 = start.pinchMz, cx = o0.x + o0.w / 2, cy = o0.y + o0.h / 2;
            m.w = Math.min(1, Math.max(0.06, o0.w * k2)); m.h = Math.min(1, Math.max(0.04, o0.h * k2));
            m.x = Math.min(1 - m.w, Math.max(0, cx - m.w / 2)); m.y = Math.min(1 - m.h, Math.max(0, cy - m.h / 2));
            preview();
          } else if (start.pinchText) { selLayer.scale = Math.min(3, Math.max(0.4, start.s0 * k2)); preview(); }
          else { viewZ.s = Math.min(4, Math.max(1, start.s0 * k2)); viewZ.x = start.vx + ((a.x + b.x) / 2 - start.mx); viewZ.y = start.vy + ((a.y + b.y) / 2 - start.my); applyViewZ(); }
          return;
        }
        setZoom(zoom0 * k2);
        return;
      }
      if (!start) return;
      if (studioOpen) {
        if (start.pinchText !== undefined) return;
        if (start.mz) {
          const r = c.getBoundingClientRect(), dx = (e.clientX - start.x) / r.width, dy = (e.clientY - start.y) / r.height, m = start.mz;
          if (start.mzMode === "size") { m.w = Math.min(1 - m.x, Math.max(0.06, start.mw0 + dx)); m.h = Math.min(1 - m.y, Math.max(0.04, start.mh0 + dy)); }
          else { m.x = Math.min(1 - m.w, Math.max(0, start.mx0 + dx)); m.y = Math.min(1 - m.h, Math.max(0, start.my0 + dy)); }
          preview(); return;
        }
        if (!start.layer) { // zoomed in: one finger looks around
          if (viewZ.s > 1) { viewZ.x = start.vx + (e.clientX - start.x); viewZ.y = start.vy + (e.clientY - start.y); applyViewZ(); }
          return;
        }
        const r = c.getBoundingClientRect();
        start.layer.cx = Math.min(0.95, Math.max(0.05, start.cx + (e.clientX - start.x) / r.width));
        start.layer.cy = Math.min(0.95, Math.max(0.05, start.cy + (e.clientY - start.y) / r.height));
        preview();
        return;
      }
      if (start.text) {
        const r = c.getBoundingClientRect();
        textState.cx = Math.min(0.95, Math.max(0.05, start.cx + (e.clientX - start.x) / r.width));
        textState.cy = Math.min(0.95, Math.max(0.05, start.cy + (e.clientY - start.y) / r.height));
        document.querySelectorAll("#vz-text-pos .seg-btn").forEach(b => b.classList.remove("active"));
        preview();
        return;
      }
      const W = c.width, H = c.height, k = W / c.getBoundingClientRect().width;
      const [dw, dh] = drawnSize(W, H);
      // Moving the pointer right moves the picture right.
      // Works both when the picture overflows (zoomed in) and when it's smaller (zoomed out).
      if (Math.abs(W - dw) > 0.5) {
        if (track && Math.abs(e.clientX - start.x) > 6) { const tx = trackPosX(W, dw); if (tx != null) start.px = tx; stopTrack("tr.manualOff"); }
        posX = Math.min(1, Math.max(0, start.px + ((e.clientX - start.x) * k) / (W - dw)));
      }
      if (Math.abs(H - dh) > 0.5) posY = Math.min(1, Math.max(0, start.py + ((e.clientY - start.y) * k) / (H - dh)));
      preview();
    });
    let lastTap = 0;
    const end = e => {
      // double-tap (touch screens don't send dblclick reliably): in the editor, zoomed in → back to normal
      if (studioOpen && e.type === "pointerup" && pointers.size === 1 && start && start.pinchText === undefined && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) {
        const now = Date.now();
        if (now - lastTap < 320) { lastTap = 0; if (viewZ.s > 1) resetViewZ(); else if (studioMode === "text" && selLayer && start.layer === selLayer) openTextSheet(selLayer); }
        else lastTap = now;
      }
      if (!studioOpen && start && !start.text && pointers.size === 1 && e.type === "pointerup" && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 8) maybeFillPop(e);
      pointers.delete(e.pointerId);
      if (pointers.size === 0) { start = null; stage.classList.remove("dragging-frame"); }
      else { const p = [...pointers.values()][0]; start = studioOpen ? null : { x: p.x, y: p.y, px: posX, py: posY }; }
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("wheel", e => {
      if (!canFrame() || studioOpen) return;
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    stage.addEventListener("dblclick", () => { if (canFrame() && !studioOpen) { posX = posY = 0.5; setZoom(1); } });
  }

  // ---------- phones: edit right on the preview ----------
  const isPhone = () => window.matchMedia("(max-width: 820px)").matches;
  function maybeFillPop(e) {
    if (!isPhone() || kind == null) return;
    const c = $("vz-canvas"), r = c.getBoundingClientRect(), k = c.width / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    const [dx, dy, dw, dh] = pictureRect(c.width, c.height);
    const inPicture = x >= dx && x <= dx + dw && y >= dy && y <= dy + dh;
    const pop = $("vz-fill-pop");
    if (inPicture) { pop.hidden = true; return; }
    pop.hidden = false; popOpenedAt = Date.now(); fillHintDone = true; $("vz-fill-hint").hidden = true; // the tap's own click must not hit a swatch
    const sr = $("vz-stage").getBoundingClientRect();
    const top = Math.min(sr.height - pop.offsetHeight - 6, Math.max(6, e.clientY - sr.top - pop.offsetHeight / 2));
    pop.style.top = top + "px";
    markFill();
  }
  let popOpenedAt = 0;
  function markFill() {
    document.querySelectorAll("#vz-fill-pop .sw").forEach(b => b.classList.toggle("active",
      fillStyle === "solid" ? (b.dataset.f || "").toLowerCase() === fillSolid.toLowerCase() || (b.classList.contains("sw-pick") && !document.querySelector(`#vz-fill-pop .sw[data-f="${fillSolid}" i]`)) : b.dataset.f === "soft"));
  }
  function setFill(f) {
    if (f === "soft" || f === "color" || f === "blur") {
      fillStyle = f;
      document.querySelectorAll("#vz-fill .seg-btn").forEach(x => x.classList.toggle("active", x.dataset.fill === (f === "color" ? "color" : "soft")));
    } else { fillStyle = "solid"; fillSolid = f; }
    markFill(); preview(); updateFillAff();
  }
  function updateAppChip() {
    const chip = $("vz-app-chip"); if (!chip) return;
    chip.textContent = t("p." + platform) + " ▾";
    document.querySelectorAll("#vz-app-menu button").forEach(b => b.classList.toggle("active", b.dataset.p === platform));
  }
  let trackChipMsg = null;
  function updateTrackChip(pct) {
    const chip = $("vz-track-chip"); if (!chip) return;
    const show = kind === "video" && !isVertical() && !isTall() && mode === "crop" && zoom >= 0.999;
    chip.hidden = !show && !track && !trackBusy;
    chip.classList.toggle("on", !!track);
    chip.textContent = trackBusy ? tf("tc.busy", { p: pct || 0 }) : track ? t("tc.on") : trackChipMsg ? t(trackChipMsg) : t("tc.idle");
  }
  function updateTools() {
    const cutting = isPhone() && !!$("vz-trim").open;
    document.body.classList.toggle("cutting", cutting); // smaller preview so the cut bar fits
    // While cutting on a phone the page stays still: only the bar's handles move.
    if (!cutting) document.documentElement.classList.remove("scroll-lock");
    else setTimeout(() => {
      const pin = document.querySelector("#panel-safezone .stage-wrap"), d = $("vz-trim");
      const y = window.scrollY + d.getBoundingClientRect().top - pin.getBoundingClientRect().bottom - 4;
      window.scrollTo(0, Math.max(0, y));
      document.documentElement.classList.add("scroll-lock");
    }, 120);
    document.querySelectorAll("#vz-tools button[data-sec]").forEach(b => b.classList.toggle("active", !!($(b.dataset.sec) && $(b.dataset.sec).open)));
  }
  // Phones: cutting gets its own screen — the preview and the bar, nothing else. Up to 3 parts, joined.
  const CUT_MAX = 3;
  let cutSnap = null, cutMoved = [];
  function cutSelectionTouched() {
    const v = $("vz-video"); if (!v.duration) return false;
    const { start, end } = trimRange(v);
    return start > 0.05 || end < v.duration - 0.05;
  }
  function updateCutAdd() {
    const b = $("cut-add"); if (!b) return;
    if (clips.length >= CUT_MAX) { b.textContent = t("cut.full"); b.disabled = true; }
    else { b.textContent = tf("cut.add", { n: clips.length }); b.disabled = false; }
  }
  function openCutSheet() {
    const v = $("vz-video");
    cutSnap = { clips: clips.map(c => ({ ...c })), start: $("vz-start").value, end: $("vz-end").value, mode: clipMode };
    const move = (el, slot) => { if (!el) return; cutMoved.push([el, el.parentNode, el.nextSibling]); $(slot).appendChild(el); };
    cutMoved = [];
    move($("vz-stage"), "cut-stage-slot");
    move($("vz-player"), "cut-player-slot");
    const body = document.querySelector("#vz-trim > .acc-body");
    move(body.querySelector(".tl-wrap"), "cut-tl-slot");
    move($("tl-ruler"), "cut-tl-slot");
    move($("vz-clips"), "cut-tl-slot");
    $("cut-sheet").hidden = false; document.body.classList.add("tx-sheet-open");
    updateCutAdd(); renderClips();
    if (v.duration) v.currentTime = trimRange(v).start;
    preview();
  }
  function closeCutSheet(apply) {
    const v = $("vz-video");
    if (apply) {
      // a part picked but not yet added counts too, when other parts exist
      if (clips.length && clips.length < CUT_MAX && cutSelectionTouched()) addClip();
      if (clips.length >= 2) { const j = document.querySelector('#vz-clip-mode .seg-btn[data-cm="join"]'); if (j) j.click(); }
    } else if (cutSnap) {
      clips.length = 0; cutSnap.clips.forEach(c => clips.push(c));
      $("vz-start").value = cutSnap.start; $("vz-end").value = cutSnap.end;
      clipMode = cutSnap.mode;
      document.querySelectorAll("#vz-clip-mode .seg-btn").forEach(x => x.classList.toggle("active", x.dataset.cm === clipMode));
    }
    if (!v.paused) v.pause();
    cutMoved.reverse().forEach(([el, parent, next]) => parent.insertBefore(el, next && next.parentNode === parent ? next : null));
    cutMoved = []; cutSnap = null;
    $("cut-sheet").hidden = true; document.body.classList.remove("tx-sheet-open");
    renderClips(); updateExportLabel(); updateSummaries(); preview();
  }

  // Phones: text is written on its own full screen and only applied when OK is pressed.
  // target: a layer to edit, or "new" to add one at the playhead.
  let sheetColor = null, sheetStyle = "outline", sheetFont = "base", sheetTarget = null, sheetWhen = "scene";
  function buildTextSheet() {
    const input = $("tx-sheet-input");
    if ($("tx-sheet-emoji").children.length) return;
    document.querySelectorAll("#vz-emoji button").forEach(b => {
      const e = document.createElement("button"); e.type = "button"; e.textContent = b.textContent;
      e.addEventListener("click", () => {
        const st = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? st;
        input.value = input.value.slice(0, st) + e.textContent + input.value.slice(en);
        input.focus(); input.selectionStart = input.selectionEnd = st + e.textContent.length;
      });
      $("tx-sheet-emoji").appendChild(e);
    });
    document.querySelectorAll("#vz-text-color button[data-c]").forEach(b => {
      const c = document.createElement("button"); c.type = "button"; c.dataset.c = b.dataset.c; c.style.setProperty("--c", b.dataset.c);
      c.setAttribute("aria-label", b.getAttribute("aria-label") || "");
      c.addEventListener("click", () => { sheetColor = c.dataset.c; markSheet(); });
      $("tx-sheet-color").appendChild(c);
    });
    document.querySelectorAll("#vz-text-font button[data-font]").forEach(b => {
      const f = b.cloneNode(true); f.classList.remove("active");
      f.addEventListener("click", () => { sheetFont = f.dataset.font; markSheet(); });
      $("tx-sheet-font").appendChild(f);
    });
    document.querySelectorAll("#tx-sheet-style .seg-btn").forEach(b => b.addEventListener("click", () => { sheetStyle = b.dataset.style; markSheet(); }));
    document.querySelectorAll("#tx-sheet-when .seg-btn").forEach(b => b.addEventListener("click", () => { sheetWhen = b.dataset.when; markSheet(); }));
  }
  function markSheet() {
    document.querySelectorAll("#tx-sheet-color button").forEach(x => x.classList.toggle("active", (x.dataset.c || "").toLowerCase() === String(sheetColor || "").toLowerCase()));
    document.querySelectorAll("#tx-sheet-style .seg-btn").forEach(x => x.classList.toggle("active", x.dataset.style === sheetStyle));
    document.querySelectorAll("#tx-sheet-font button").forEach(x => x.classList.toggle("active", x.dataset.font === sheetFont));
    document.querySelectorAll("#tx-sheet-when .seg-btn").forEach(x => x.classList.toggle("active", x.dataset.when === sheetWhen));
  }
  function openTextSheet(target) {
    buildTextSheet();
    sheetTarget = target || "new";
    const l = typeof sheetTarget === "string" ? null : sheetTarget; // "new" / "newFixed" = a fresh caption
    const last = layers[layers.length - 1];
    $("tx-sheet-input").value = l ? l.text : "";
    sheetColor = l ? l.color : (last ? last.color : "#ffffff");
    sheetStyle = l ? l.style : (last ? last.style : "outline");
    sheetFont = l ? l.font : (last ? last.font : "bold");
    sheetWhen = l ? (l.fixed ? "fixed" : "scene") : (sheetTarget === "newFixed" ? "fixed" : "scene");
    markSheet();
    $("tx-sheet").hidden = false; document.body.classList.add("tx-sheet-open");
    setTimeout(() => $("tx-sheet-input").focus(), 50);
  }
  function closeTextSheet(apply) {
    const text = $("tx-sheet-input").value.replace(/\s+$/, "").slice(0, 200);
    if (apply) {
      if (typeof sheetTarget === "string") { // a new caption
        if (text) {
          const l = { text, color: sheetColor, style: sheetStyle, font: sheetFont, size: "m", scale: 1, cx: 0.5, cy: 0.5, wrap: 0.86, start: 0, end: Infinity };
          if (sheetWhen === "fixed" || !studioOpen) { l.fixed = true; l.cy = 0.2; } else placeScene(l, stNow());
          layers.push(l); selLayer = l;
          if (!l.fixed && kind === "video") { stT = l.start + 0.01; $("vz-video").currentTime = stT; }
        }
      } else if (sheetTarget) {
        Object.assign(sheetTarget, { text, color: sheetColor, style: sheetStyle, font: sheetFont });
        if (sheetWhen === "fixed" && !sheetTarget.fixed) Object.assign(sheetTarget, { fixed: true, start: 0, end: Infinity });
        else if (sheetWhen === "scene" && sheetTarget.fixed) { sheetTarget.fixed = false; placeScene(sheetTarget, stNow()); }
        if (!text) { layers.splice(layers.indexOf(sheetTarget), 1); selLayer = null; }
      }
    }
    $("tx-sheet-input").blur();
    $("tx-sheet").hidden = true;
    if (!studioOpen) document.body.classList.remove("tx-sheet-open");
    renderLanes(); preview();
  }

  // ---- the text editor screen ----
  // 📌 fixed captions show the whole way through; ⏱ scene captions sit in one row, one after another.
  let studioSnap = null, studioMoved = [];
  const sceneLayers = () => layers.filter(l => !l.fixed).sort((a, b) => a.start - b.start);
  const studioDur = () => { const v = $("vz-video"); return kind === "video" && v.duration ? v.duration : 1; };
  const MIN_LEN = 0.5;
  // A new scene caption never shortens one that is already there: it goes into the first free
  // space from the white line on (right after a caption that is running), 3 s long or up to the next one.
  function placeScene(l, tm, pool) {
    const dur = studioDur(), list = (pool ? pool.slice().sort((a, b) => a.start - b.start) : sceneLayers()).filter(c => c !== l), want = 3;
    let st = Math.max(0, Math.min(tm, dur - MIN_LEN));
    for (let guard = 0; guard < 50; guard++) {
      const cur = list.find(c => st >= c.start - 1e-3 && st < c.end);
      if (cur) { st = cur.end; continue; }
      const next = list.find(c => c.start > st + 1e-3);
      const room = (next ? next.start : dur) - st;
      if (room >= Math.min(1, want)) break;        // at least 1 s free here
      if (!next) break;
      st = next.end;                               // too tight: try after the next one
    }
    st = Math.min(st, Math.max(0, dur - MIN_LEN));
    const next = list.find(c => c.start > st + 1e-3);
    l.start = st; l.end = Math.max(st + MIN_LEN, Math.min(dur, st + want, next ? next.start : dur));
  }
  let stT = null;
  const stNow = () => (stT != null ? stT : $("vz-video").currentTime);
  let lastStripSnap = null;
  // The same screen also does cutting: then the blocks are the parts to keep (up to 3, joined).
  let studioMode = "text", cutItems = [];
  const CUT_COLORS = ["#4DD8FF", "#FFE14D", "#FF7AB6"];
  const stList = () => (studioMode === "cut" ? cutItems.slice().sort((a, b) => a.start - b.start)
    : studioMode === "blur" ? mosaics.slice().sort((a, b) => a.start - b.start) : sceneLayers());
  function openStudio(mode) {
    studioMode = mode === "cut" || mode === "blur" ? mode : "text";
    const v = $("vz-video");
    const m = studioMode === "text" ? mainSpec() : null;
    studioSnap = { layers: layers.map(l => ({ ...l })), main: $("vz-text").value, mosaics: mosaics.map(m => ({ ...m })) };
    if (studioMode === "cut") cutItems = clips.map((c, i) => ({ start: c.start, end: c.end, color: CUT_COLORS[i % 3] }));
    $("st-title").textContent = t(studioMode === "cut" ? "tool.cut" : studioMode === "blur" ? "tool.mosaic" : "tool.text");
    $("st-add").textContent = t(studioMode === "cut" ? "cut2.add" : studioMode === "blur" ? "mz.add" : "st.add");
    $("st-edit").hidden = studioMode !== "text";
    $("st-save").hidden = studioMode !== "cut";
    $("tx-studio").classList.toggle("cut-mode", studioMode === "cut");
    if (m) { // the page's single text (e.g. from an AI link) becomes a 📌 fixed caption
      const { main, ...rest } = m;
      layers.unshift({ ...rest, start: 0, end: Infinity, fixed: true });
      $("vz-text").value = ""; $("vz-text").dispatchEvent(new Event("input"));
    }
    studioOpen = true; selLayer = null;
    studioMoved = [];
    const move = (el, slot) => { studioMoved.push([el, el.parentNode, el.nextSibling]); $(slot).appendChild(el); };
    move($("vz-stage"), "st-stage-slot");
    move($("vz-player"), "st-player-slot");
    $("tx-studio").hidden = false; document.body.classList.add("tx-sheet-open");
    renderLanes(); preview();
    buildFilm();
  }
  function closeStudio(apply) {
    const v = $("vz-video");
    if (studioMode === "cut" && apply) {
      clips.length = 0;
      stList().forEach(c => clips.push({ start: c.start, end: Math.min(studioDur(), c.end) }));
      if (clips.length >= 2) { const j = document.querySelector('#vz-clip-mode .seg-btn[data-cm="join"]'); if (j) j.click(); }
      renderClips(); updateExportLabel();
    }
    if (!apply && studioSnap) {
      mosaics.length = 0; studioSnap.mosaics.forEach(m => mosaics.push(m));
      layers.length = 0; studioSnap.layers.forEach(l => layers.push(l));
      $("vz-text").value = studioSnap.main; $("vz-text").dispatchEvent(new Event("input"));
    }
    if (!v.paused) v.pause();
    studioMoved.reverse().forEach(([el, parent, next]) => parent.insertBefore(el, next && next.parentNode === parent ? next : null));
    studioMoved = []; studioSnap = null; studioOpen = false; selLayer = null; stT = null; resetViewZ();
    $("tx-studio").hidden = true; document.body.classList.remove("tx-sheet-open");
    updateSummaries(); preview();
  }
  function selectLayer(l, seek) {
    selLayer = l;
    const v = $("vz-video");
    if (l && !l.fixed && seek && kind === "video" && v.duration && !layerOn(l, stNow())) { stT = Math.min(l.end - 0.05, l.start + 0.01); v.currentTime = stT; }
    renderLanes(); preview();
  }
  // The strip starts at the playhead (a white line near the left edge) and shows the next 15 s.
  const ST_WIN = 15, ST_LEFT = 14; // px from the left edge to the white line
  function stView() {
    const w = $("st-strip").clientWidth || 360, spp = ST_WIN / w;
    return { v0: stNow() - ST_LEFT * spp, win: ST_WIN, spp, w };
  }
  function renderLanes() {
    const track = $("st-track"); if (!track) return;
    // ✨ title: one small button (the title itself shows only on the video)
    const fx = $("st-fixed"); fx.innerHTML = "";
    fx.hidden = studioMode !== "text";
    if (studioMode === "text") {
      const tb = document.createElement("button"); tb.type = "button"; tb.className = "st-tplbtn" + (titleLayers().length ? " has" : "");
      tb.textContent = t(titleLayers().length ? "tpl.edit" : "tpl.add");
      tb.addEventListener("click", openTemplate);
      fx.appendChild(tb);
    }
    // ⏱ one row
    track.innerHTML = "";
    const dur = studioDur(), view = stView(), list = stList();
    if (!list.length && studioMode !== "text") { const e = document.createElement("div"); e.className = "st-empty"; e.textContent = t(studioMode === "cut" ? "cut2.whole" : "mz.empty"); track.appendChild(e); }
    list.forEach((l, i) => {
      const b = document.createElement("div"); b.className = "st-block" + (l === selLayer ? " sel" : "") + (l === selLayer && lastStripSnap != null ? " snapped" : "");
      b.style.left = ((l.start - view.v0) / view.win) * 100 + "%";
      b.style.width = ((Math.min(dur, l.end) - l.start) / view.win) * 100 + "%";
      b.style.setProperty("--c", l.color || "#4c6ef5");
      const label = studioMode !== "text" ? `${(Math.min(dur, l.end) - l.start).toFixed(1)}s` : l.text.split("\n")[0];
      b.innerHTML = `<span class="st-grip l"></span><i>${i + 1}</i><b>${escapeHtml(label)}</b><span class="st-grip r"></span>`;
      b.dataset.k = i;
      track.appendChild(b);
      if (l === selLayer) ["l", "r"].forEach(side => {
        const tab = document.createElement("div"); tab.className = "st-tab " + side + (lastStripSnap != null ? " snapped" : ""); tab.dataset.k = i; tab.dataset.side = side;
        track.appendChild(tab);
      });
    });
    placeTabs(view);
    $("st-edit").disabled = $("st-del").disabled = !selLayer;
    if (studioMode === "cut") { $("st-add").disabled = cutItems.length >= CUT_MAX; $("st-add").textContent = t(cutItems.length >= CUT_MAX ? "cut2.full" : "cut2.add"); }
    else $("st-add").disabled = false;
    updateStudioHead();
  }
  // Grab tabs sit outside the selected block's ends, a fingertip wide, so even a tiny block can be stretched again.
  function placeTabs(view) {
    const list = stList(), dur = studioDur();
    $("st-track").querySelectorAll(".st-tab").forEach(tab => {
      const l = list[+tab.dataset.k]; if (!l) return;
      const t0 = tab.dataset.side === "l" ? l.start : Math.min(dur, l.end);
      tab.style.left = ((t0 - view.v0) / view.win) * 100 + "%";
    });
  }
  function updateStudioHead() {
    const h = $("st-head"); if (!h || !studioOpen) return;
    const view = stView();
    h.style.left = ST_LEFT + "px";
    $("st-head-t").textContent = fmtClip(stNow());
    $("st-track").querySelectorAll(".st-block").forEach(b => {
      const l = stList()[+b.dataset.k]; if (l) b.style.left = ((l.start - view.v0) / view.win) * 100 + "%";
    });
    placeTabs(view);
    drawRuler(view); drawFilm(view);
  }
  // Time marks: a tick every second, a label every 5 s (0s, 5s, 10s…)
  function drawRuler(view) {
    const r = $("st-ruler"); if (!r) return;
    const dur = studioDur(), out = [];
    for (let s0 = Math.max(0, Math.floor(view.v0)); s0 <= Math.min(dur, view.v0 + view.win + 1); s0++) {
      const x = ((s0 - view.v0) / view.win) * 100;
      out.push(s0 % 5 === 0 ? `<span class="tk big" style="left:${x}%"><em>${s0 < 60 ? s0 + "s" : fmtClip(s0).replace(/\.\d$/, "")}</em></span>` : `<span class="tk" style="left:${x}%"></span>`);
    }
    r.innerHTML = out.join("");
  }
  // Film strip: small pictures of the video taken once when the editor opens (on the device).
  let film = { url: null, step: 1, frames: [], busy: false };
  async function buildFilm() {
    if (kind !== "video" || !objectUrl || film.url === objectUrl) return;
    const dur = studioDur();
    film = { url: objectUrl, step: dur <= 90 ? 1 : dur / 90, frames: [], busy: true };
    const my = film, v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = objectUrl;
    await new Promise(r => { v.onloadeddata = r; v.onerror = r; setTimeout(r, 4000); });
    const c = document.createElement("canvas"), H = 80;
    const vw = v.videoWidth || 16, vh = v.videoHeight || 9;
    c.height = H; c.width = Math.round(H * vw / vh);
    const g = c.getContext("2d");
    for (let t = 0; t < dur && film === my; t += my.step) {
      await seekTo(v, Math.min(dur - 0.05, t + 0.05));
      try { g.drawImage(v, 0, 0, c.width, c.height); my.frames.push(await createImageBitmap(c)); } catch (e) { break; }
      if (studioOpen && my.frames.length % 4 === 1) drawFilm(stView());
    }
    my.busy = false; v.removeAttribute("src"); v.load();
    if (studioOpen) drawFilm(stView());
  }
  function drawFilm(view) {
    const cv = $("st-film"); if (!cv) return;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    const dur = studioDur(), pps = w / view.win;
    g.fillStyle = "rgba(255,255,255,.06)";
    const x0 = Math.max(0, (0 - view.v0) * pps), x1 = Math.min(w, (dur - view.v0) * pps);
    g.fillRect(x0, 0, Math.max(0, x1 - x0), h);
    if (film.url !== objectUrl) return;
    const step = film.step, tw = step * pps;
    for (let i = Math.max(0, Math.floor(view.v0 / step)); i < film.frames.length; i++) {
      const t = i * step, x = (t - view.v0) * pps; if (x > w) break;
      const bmp = film.frames[i]; if (!bmp) continue;
      // cover-fit each picture into its 1-step slot
      const sw = Math.min(bmp.width, bmp.height * tw / h), sx = (bmp.width - sw) / 2;
      g.drawImage(bmp, sx, 0, sw, bmp.height, x, 0, Math.min(tw, (dur - t) * pps) + 0.5, h);
    }
  }
  function stripSnap(p) {
    if (p === lastStripSnap) return;
    lastStripSnap = p;
    if (p == null) return;
    try { navigator.vibrate && navigator.vibrate(8); } catch (e) {}
    const h = $("st-head"); h.classList.remove("snap"); void h.offsetWidth; h.classList.add("snap");
  }
  function bindStudio() {
    const strip = $("st-strip"), v = () => $("vz-video");
    $("vz-video").addEventListener("play", () => { stT = null; });
    let drag = null;
    const setTime = tm => {
      const dur = studioDur();
      tm = Math.min(dur - 0.01, Math.max(0, tm));
      stT = tm;
      if (kind === "video" && v().duration) { if (!v().paused) v().pause(); v().currentTime = tm; }
      renderLanes(); preview();
    };
    // Swipe a caption to move it, drag its ends to change its length; it never runs into its neighbours.
    // Swipe an empty spot to move along the video. A tap picks a caption.
    const EDGE = 22;
    strip.addEventListener("pointerdown", e => {
      try { strip.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
      const r = strip.getBoundingClientRect(), view = stView();
      const block = e.target.closest(".st-block"), tab = e.target.closest(".st-tab");
      let mode = "scrub", l = null;
      if (tab) { l = stList()[+tab.dataset.k]; mode = tab.dataset.side; }
      else if (block) {
        l = stList()[+block.dataset.k];
        const br = block.getBoundingClientRect();
        const wide = br.width > EDGE * 2.6;
        if (e.clientX - br.left <= EDGE && (wide || e.clientX < br.left + br.width / 3)) mode = "l";
        else if (br.right - e.clientX <= EDGE && (wide || e.clientX > br.right - br.width / 3)) mode = "r";
        else mode = "move";
        if (selLayer !== l) selectLayer(l, false);
      }
      const list = stList(), i = l ? list.indexOf(l) : -1;
      drag = { x: e.clientX, t0: stNow(), spp: view.win / r.width, r, moved: false, mode, l,
               s: l ? l.start : 0, en: l ? l.end : 0, lo: i > 0 ? list[i - 1].end : 0, hi: i >= 0 && list[i + 1] ? list[i + 1].start : studioDur() };
    });
    strip.addEventListener("pointermove", e => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) > 5) drag.moved = true;
      if (!drag.moved) return;
      const d = (e.clientX - drag.x) * drag.spp;
      if (drag.mode === "scrub") { setTime(drag.t0 - d); return; }
      const l = drag.l;
      // never shorter than the two handles side by side (~36px), and at least 0.5 s
      const minLen = Math.max(MIN_LEN, 36 * drag.spp), tol = 14 * drag.spp;
      // snap: the neighbours' edges and the white line catch an edge that comes close
      const pts = [drag.lo, drag.hi, stNow()];
      const snap = (tm, ok) => { for (const p of pts) if (Math.abs(p - tm) <= tol && ok(p)) { stripSnap(p); return p; } stripSnap(null); return tm; };
      if (drag.mode === "move") {
        const len = drag.en - drag.s;
        let st = Math.min(drag.hi - len, Math.max(drag.lo, drag.s + d));
        const ss = snap(st, p => p + len <= drag.hi);
        if (ss !== st) st = ss; else { const ee = snap(st + len, p => p - len >= drag.lo); if (ee !== st + len) st = ee - len; }
        l.start = st; l.end = st + len;
      } else if (drag.mode === "l") {
        let st = Math.min(drag.en - minLen, Math.max(drag.lo, drag.s + d));
        l.start = snap(st, p => p <= drag.en - minLen && p >= drag.lo);
      } else {
        let en = Math.max(drag.s + minLen, Math.min(drag.hi, drag.en + d));
        l.end = snap(en, p => p >= drag.s + minLen && p <= drag.hi);
      }
      renderLanes(); preview();
    });
    const up = () => {
      if (drag) {
        if (!drag.moved) { if (drag.l) selectLayer(drag.l, true); else selectLayer(null, false); }
        else if (drag.l && !layerOn(drag.l, stNow())) setTime(drag.mode === "r" ? drag.l.end - 0.05 : drag.l.start + 0.01); // show the text you just moved
      }
      drag = null; stripSnap(null);
    };
    strip.addEventListener("pointerup", up); strip.addEventListener("pointercancel", up);
    $("st-add").addEventListener("click", () => {
      const vv = v(); if (!vv.paused) vv.pause();
      if (studioMode === "text") { openTextSheet("new"); return; }
      if (studioMode === "blur") {
        const m = { x: 0.3, y: 0.38, w: 0.4, h: 0.16, start: 0, end: 0, color: "#4c6ef5" };
        placeScene(m, stNow(), mosaics);
        mosaics.push(m); selLayer = m;
        if (kind === "video") { stT = m.start + 0.01; vv.currentTime = stT; }
        renderLanes(); preview(); return;
      }
      if (cutItems.length >= CUT_MAX) return;
      const it = { start: 0, end: 0, color: CUT_COLORS[cutItems.length % 3] };
      // a new part starts at the white line and runs 5 s (or to the next part / the end)
      const dur = studioDur(), list = stList();
      let st = Math.max(0, Math.min(stNow(), dur - MIN_LEN));
      const cur = list.find(c => st >= c.start && st < c.end);
      if (cur) st = cur.end;
      const next = list.find(c => c.start >= st);
      const en = Math.min(dur, st + 5, next ? next.start : dur);
      if (en - st < MIN_LEN) return;
      it.start = st; it.end = en; cutItems.push(it); selLayer = it; renderLanes(); preview();
    });
    $("st-edit").addEventListener("click", () => { if (selLayer) openTextSheet(selLayer); });
    $("st-del").addEventListener("click", () => {
      if (!selLayer) return;
      const arr = studioMode === "cut" ? cutItems : studioMode === "blur" ? mosaics : layers;
      arr.splice(arr.indexOf(selLayer), 1); selLayer = null; renderLanes(); preview();
    });
    $("st-save").addEventListener("click", () => { closeStudio(true); if (!exporting) $("vz-export").click(); });
    const delSel = () => {
      if (!selLayer) return;
      const arr = studioMode === "cut" ? cutItems : studioMode === "blur" ? mosaics : layers;
      const i = arr.indexOf(selLayer); if (i >= 0) arr.splice(i, 1);
      selLayer = null; renderLanes(); preview();
    };
    $("tx-del").addEventListener("pointerdown", e => e.stopPropagation());
    $("tx-del").addEventListener("click", e => { e.stopPropagation(); delSel(); });
    let resetArm = 0;
    $("st-reset").addEventListener("click", () => {
      const b = $("st-reset");
      if (Date.now() - resetArm > 2500) { resetArm = Date.now(); b.textContent = t("st.resetAsk"); b.classList.add("armed");
        setTimeout(() => { if (Date.now() - resetArm >= 2500) { b.textContent = t("st.reset"); b.classList.remove("armed"); } }, 2600); return; }
      resetArm = 0; b.textContent = t("st.reset"); b.classList.remove("armed");
      if (studioMode === "cut") cutItems.length = 0;
      else if (studioMode === "blur") mosaics.length = 0;
      else { layers.length = 0; $("vz-text").value = ""; $("vz-text").dispatchEvent(new Event("input")); }
      selLayer = null; renderLanes(); preview();
    });
    $("st-ok").addEventListener("click", () => closeStudio(true));
    $("st-cancel").addEventListener("click", () => closeStudio(false));
    $("vz-stage").addEventListener("dblclick", e => {
      if (!studioOpen) return;
      if (viewZ.s > 1) { resetViewZ(); return; }
      if (studioMode === "text" && selLayer) openTextSheet(selLayer);
    });
  }

  // ✨ Title template: two lines shown the whole video, just under the app's top bar.
  // Pick a sample (design + example words), then edit the words. Writing happens only here.
  const TPL_SAMPLES = [
    { key: "tpl.s1", a: { color: "#4DD8FF", style: "outline", font: "bold", size: "m" }, b: { color: "#ffffff", style: "outline", font: "bold", size: "l" },
      ex: ["박지성 자비없는 움직임", "아스널 역대급 치욕의 날!"], exEn: ["Park's ruthless move", "Arsenal's worst day!"] },
    { key: "tpl.s2", a: { color: "#FFE14D", style: "box", font: "base", size: "s" }, b: { color: "#ffffff", style: "outline", font: "bold", size: "l" },
      ex: ["모르면 손해", "아이폰 숨은 기능 3가지"], exEn: ["Don't miss this", "3 hidden iPhone tricks"] },
    { key: "tpl.s3", a: { color: "#FF7AB6", style: "shadow", font: "jua", size: "m" }, b: { color: "#ffffff", style: "shadow", font: "jua", size: "l" },
      ex: ["솔직 후기", "3개월 써보니 결론은?"], exEn: ["Honest review", "After 3 months…"] },
    { key: "tpl.s4", a: { color: "#FF4D4D", style: "box", font: "bold", size: "s" }, b: { color: "#FFE14D", style: "outline", font: "bold", size: "l" },
      ex: ["⚠️ 충격", "이거 절대 하지 마세요"], exEn: ["⚠️ Warning", "Never do this"] },
    { key: "tpl.s5", a: { color: "#ffffff", style: "shadow", font: "pen", size: "m" }, b: { color: "#ffffff", style: "outline", font: "jua", size: "l" },
      ex: ["평범한 직장인의", "퇴근 후 루틴 🌙"], exEn: ["An ordinary office worker's", "evening routine 🌙"] }
  ];
  let tplIdx = 0, tplColor = null;
  const titleLayers = () => layers.filter(l => l.title);
  function exOf(sm) { return currentLang === "ko" ? sm.ex : sm.exEn; }
  function openTemplate() {
    const v = $("vz-video"); if (!v.paused) v.pause();
    const row = $("tpl-samples");
    if (!row.children.length) TPL_SAMPLES.forEach((sm, i) => {
      const c = document.createElement("button"); c.type = "button"; c.className = "tpl-card"; c.dataset.i = i;
      c.innerHTML = `<small></small><span class="l1"></span><b class="l2"></b>`;
      c.addEventListener("click", () => pickSample(i, true));
      row.appendChild(c);
    });
    // fill the cards (language may have changed)
    row.querySelectorAll(".tpl-card").forEach(c => {
      const sm = TPL_SAMPLES[+c.dataset.i], ex = exOf(sm);
      c.querySelector("small").textContent = t(sm.key);
      const l1 = c.querySelector(".l1"), l2 = c.querySelector(".l2");
      l1.textContent = ex[0]; l2.textContent = ex[1];
      styleLine(l1, sm.a); styleLine(l2, sm.b);
    });
    const cur = titleLayers();
    const one = cur.find(l => l.title === 1), two = cur.find(l => l.title === 2);
    tplIdx = cur.length ? (cur[0].tpl || 0) : 0;
    $("tpl-1").value = one ? one.text : ""; $("tpl-2").value = two ? two.text : "";
    tplColor = one ? one.color : null;
    if (!cur.length) pickSample(0, true); else pickSample(tplIdx, false);
    $("tpl-clear").hidden = !cur.length;
    $("tpl-sheet").hidden = false;
  }
  function styleLine(el, st) {
    el.style.color = st.style === "box" ? (luminance(st.color) > 0.6 ? "#111" : "#fff") : st.color;
    el.style.background = st.style === "box" ? st.color : "none";
    el.style.fontFamily = FONTS[st.font].css; el.style.fontWeight = FONTS[st.font].weight;
    el.classList.toggle("box", st.style === "box"); el.classList.toggle("shadow", st.style === "shadow");
  }
  // fillWords: put the sample's example words in (only where the user hasn't written their own)
  function pickSample(i, fillWords) {
    const prev = TPL_SAMPLES[tplIdx], sm = TPL_SAMPLES[i];
    if (fillWords) {
      const pex = exOf(prev), ex = exOf(sm);
      if (!$("tpl-1").value || $("tpl-1").value === pex[0]) $("tpl-1").value = ex[0];
      if (!$("tpl-2").value || $("tpl-2").value === pex[1]) $("tpl-2").value = ex[1];
      tplColor = null;
    }
    tplIdx = i;
    document.querySelectorAll("#tpl-samples .tpl-card").forEach(c => c.classList.toggle("active", +c.dataset.i === i));
    paintTpl();
  }
  function paintTpl() {
    const sm = TPL_SAMPLES[tplIdx];
    const a = { ...sm.a, color: tplColor || sm.a.color };
    document.querySelectorAll("#tpl-color button").forEach(b => b.classList.toggle("active", b.dataset.c === a.color));
    $("tpl-pv1").textContent = $("tpl-1").value; styleLine($("tpl-pv1"), a);
    $("tpl-pv2").textContent = $("tpl-2").value; styleLine($("tpl-pv2"), sm.b);
  }
  function closeTemplate(apply, clear) {
    if (apply || clear) {
      titleLayers().forEach(l => layers.splice(layers.indexOf(l), 1));
      selLayer = null;
    }
    if (apply && !clear) {
      const sm = TPL_SAMPLES[tplIdx], a = $("tpl-1").value.trim(), b = $("tpl-2").value.trim();
      const base = { scale: 1, cx: 0.5, wrap: 0.92, start: 0, end: Infinity, fixed: true, tpl: tplIdx };
      if (a) layers.push({ ...base, ...sm.a, color: tplColor || sm.a.color, text: a, title: 1, cy: b ? 0.17 : 0.19 });
      if (b) layers.push({ ...base, ...sm.b, text: b, title: 2, cy: a ? 0.235 : 0.2 });
    }
    $("tpl-1").blur(); $("tpl-2").blur();
    $("tpl-sheet").hidden = true;
    renderLanes(); preview();
  }
  function bindPhoneEdit() {
    $("vz-app-chip").addEventListener("click", e => { e.stopPropagation(); $("vz-app-menu").hidden = !$("vz-app-menu").hidden; });
    document.querySelectorAll("#vz-app-menu button").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      const seg = document.querySelector(`#vz-platform .seg-btn[data-p="${b.dataset.p}"]`); if (seg) seg.click();
      $("vz-app-menu").hidden = true; updateAppChip();
    }));
    document.querySelectorAll("#vz-fill-pop .sw[data-f]").forEach(b => b.addEventListener("click", e => { e.stopPropagation(); if (Date.now() - popOpenedAt < 400) return; setFill(b.dataset.f); $("vz-fill-pop").hidden = true; }));
    $("vz-fill-custom").addEventListener("input", e => setFill(e.target.value));
    $("vz-fill-custom").addEventListener("change", () => { $("vz-fill-pop").hidden = true; });
    document.addEventListener("pointerdown", e => {
      if (!e.target.closest("#vz-fill-pop")) { if (!e.target.closest("#vz-stage")) $("vz-fill-pop").hidden = true; }
      if (!e.target.closest("#vz-app-menu, #vz-app-chip")) $("vz-app-menu").hidden = true;
    });
    $("vz-track-chip").addEventListener("click", e => {
      e.stopPropagation();
      if (trackBusy) stopTrack(null); else if (track) stopTrack("tr.offMsg"); else { trackChipMsg = null; runTrack(); }
    });
    document.querySelectorAll("#vz-tools button[data-sec]").forEach(b => b.addEventListener("click", () => {
      if (b.dataset.sec === "sec-text" && isPhone()) { openStudio("text"); return; }
      if (b.dataset.sec === "vz-trim" && isPhone()) { openStudio("cut"); return; }
      if (b.dataset.sec === "mosaic") { openStudio("blur"); return; }
      const d = $(b.dataset.sec); if (!d) return;
      d.open = !d.open; updateTools();
    }));
    document.querySelectorAll("#vz-acc details.acc").forEach(d => d.addEventListener("toggle", updateTools));
    // Scroll lock without overflow:hidden (that would break the sticky header): just swallow scroll gestures.
    const locked = () => document.documentElement.classList.contains("scroll-lock");
    document.addEventListener("touchmove", e => { if (locked() && e.cancelable) e.preventDefault(); }, { passive: false });
    document.addEventListener("wheel", e => { if (locked() && e.cancelable && !e.target.closest("#vz-stage")) e.preventDefault(); }, { passive: false });
    $("vz-ai-line").addEventListener("click", () => $("ai-open").click());
    // 💾 in the tool bar = the page's save button; it shows the progress while saving.
    $("vz-tool-save").addEventListener("click", () => { if (exporting) stopExport(); else $("vz-export").click(); });
    const syncSave = () => {
      const b = $("vz-tool-save"), bar = $("vz-progress");
      if (exporting && !bar.hidden) { b.textContent = tf("tool.stopping", { p: parseInt(bar.firstElementChild.style.width, 10) || 0 }); b.classList.add("busy"); }
      else { b.textContent = t("tool.save"); b.classList.remove("busy"); }
    };
    new MutationObserver(syncSave).observe($("vz-progress"), { attributes: true, subtree: true, attributeFilter: ["style", "hidden"] });
    // Phones: the save message shows briefly as a toast, then goes away.
    let toastT = 0;
    new MutationObserver(() => {
      clearTimeout(toastT);
      if (isPhone() && !exporting && $("vz-status").textContent) toastT = setTimeout(() => { if (!exporting) $("vz-status").textContent = ""; }, 4000);
    }).observe($("vz-status"), { childList: true, characterData: true, subtree: true });
    $("cut-ok").addEventListener("click", () => closeCutSheet(true));
    $("tpl-ok").addEventListener("click", () => closeTemplate(true));
    $("tpl-cancel").addEventListener("click", () => closeTemplate(false));
    $("tpl-clear").addEventListener("click", () => closeTemplate(false, true));
    ["#4DD8FF", "#FFE14D", "#FF7AB6", "#5CFF8A", "#FF4D4D", "#ffffff"].forEach(c => {
      const b = document.createElement("button"); b.type = "button"; b.dataset.c = c; b.style.setProperty("--c", c);
      b.addEventListener("click", () => { tplColor = c; paintTpl(); });
      $("tpl-color").appendChild(b);
    });
    ["tpl-1", "tpl-2"].forEach(id => $(id).addEventListener("input", paintTpl));
    // Save straight from the cut screen: apply the parts, go back, and start saving (progress shows on 💾).
    $("cut-save").addEventListener("click", () => { closeCutSheet(true); if (!exporting) $("vz-export").click(); });
    $("cut-cancel").addEventListener("click", () => closeCutSheet(false));
    $("cut-add").addEventListener("click", () => {
      if (clips.length >= CUT_MAX) return;
      const v = $("vz-video"); if (!v.duration) return;
      addClip(); updateCutAdd();
    });
    bindStudio();
    $("tx-sheet-ok").addEventListener("click", () => closeTextSheet(true));
    $("tx-sheet-cancel").addEventListener("click", () => closeTextSheet(false));
    updateAppChip();
  }

  // ---------- overlay ----------
  function renderOverlay() {
    Overlay.render($("vz-overlays"), {
      platform,
      showGrid: platform === "reels" || platform === "tiktok", // profile grid shows a 3:4 crop; always marked, lightly
      showBoxes: false,
      strength: exporting ? 0 : 1
    });
  }

  // ---------- player ----------
  function updatePlayer() {
    const v = $("vz-video");
    if (kind !== "video" || !v.duration) return;
    keepInRange();
    updateTimelineHead();
    $("vz-seek").value = Math.round((v.currentTime / v.duration) * 1000);
    $("vz-time").textContent = fmtTime(v.currentTime).replace(/\.\d+$/, "");
    $("vz-play").textContent = v.paused ? "▶" : "❚❚";
    updateStudioHead();
  }

  // ---------- fit info ----------
  function ratioLabel(w, h) {
    const r = w / h;
    const known = [["16:9", 16 / 9], ["9:16", 9 / 16], ["1:1", 1], ["4:5", 4 / 5], ["4:3", 4 / 3], ["3:4", 3 / 4], ["21:9", 21 / 9]];
    const k = known.find(([, v]) => Math.abs(r - v) < 0.03);
    return k ? k[0] : `${w}×${h}`;
  }
  function updateFitUI() {
    const [w, h] = dims();
    const info = $("vz-info"), bubble = $("vz-bubble");
    const loaded = !!w;
    $("vz-fit-ph").hidden = loaded;
    $("vz-fit").hidden = !loaded;
    $("vz-drop").hidden = loaded;
    $("vz-filebar").hidden = !loaded;
    $("vz-remove").hidden = !loaded;
    $("vz-to-thumb").hidden = !(loaded && kind === "video");
    info.hidden = !loaded;
    $("vz-stage").classList.toggle("can-frame", loaded);
    if (!loaded) { bubble.hidden = true; updateSummaries(); return; }
    const vertical = isVertical();
    $("sec-fit").hidden = vertical;
    updateTrackUI();
    $("vz-trim").hidden = kind !== "video";
    $("vz-export-label").textContent = t(kind === "image" ? "vz.saveImage" : (vertical ? "vz.saveEdited" : "rf.export"));
    $("vz-export-sub").textContent = kind === "image" ? "PNG" : t("rf.exportSub");
    updateExportLabel();
    if (vertical) {
      info.className = "badge ok";
      info.textContent = t("vz.isVertical");
      bubble.hidden = true;
    } else {
      info.className = "badge warn";
      info.textContent = isTall() ? t("vz.tall") : tf("vz.notVertical", { r: ratioLabel(w, h) });
      bubble.hidden = false;
      clearTimeout(updateFitUI.timer);
      updateFitUI.timer = setTimeout(() => { bubble.hidden = true; }, 5000);
    }
    updateSummaries();
    updateFillAff();
  }

  // Each folded section shows its current value, so people rarely need to open it.
  function updateSummaries() {
    $("sum-app").textContent = t("p." + platform);
    updateAppChip(); updateTrackChip();
    $("sum-fit").textContent = t(mode === "crop" ? "rf.crop" : "rf.blur") + (track && mode === "crop" ? " · 🎯" : "");
    $("sum-zoom").textContent = Math.round(zoom * 100) + "%";
    const tv = textValue().replace(/\s+/g, " ");
    $("sum-text").textContent = tv ? (tv.length > 8 ? tv.slice(0, 8) + "…" : tv) : t("sum.none");
    updateRankUI();
    updateChartUI();
    const v = $("vz-video");
    if (kind === "video" && v.duration) {
      const { start, end } = trimRange(v);
      $("sum-trim").textContent = clips.length ? tf("clip.count", { n: clips.length }) : `${start.toFixed(1)}–${end.toFixed(1)}s`;
    }
  }

  function removeMedia() {
    if (exporting) return;
    track = null; trackBusy = 0; if ($("tr-status")) { $("tr-status").hidden = true; $("tr-progress").hidden = true; }
    const v = $("vz-video");
    v.pause();
    document.querySelector("#vz-file").closest(".file-drop").classList.remove("has-file");
    v.removeAttribute("src");
    v.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (SharedFile.file === currentFile) SharedFile.file = null;
    objectUrl = null; kind = null; img = null; frameTime = null; rulerFor = null; currentFile = null;
    clips.length = 0; renderClips();
    posX = posY = 0.5; zoom = 1;
    $("vz-file").value = "";
    $("vz-name").textContent = "";
    $("vz-status").textContent = "";
    $("vz-player").hidden = true; $("vz-tools").hidden = true; $("vz-fill-pop").hidden = true; $("vz-app-chip").hidden = true; $("vz-track-chip").hidden = true;
    $("vz-empty").hidden = false;
    $("vz-export").disabled = true;
    document.querySelectorAll("#vz-acc details.acc").forEach(d => { d.open = false; });
    updateFitUI();
    preview();
  }



  // ---------- 🎯 follow the person (auto reframe) ----------
  let track = null, trackBusy = 0; // trackBusy: run id, 0 = idle
  function trackTime() { return frameTime != null ? frameTime : $("vz-video").currentTime; }
  function trackPosX(W, dw) {
    if (!track || kind !== "video" || dw <= W + 0.5) return null;
    const f = Reframe.at(track, trackTime());
    return f == null ? null : clamp01((W / 2 - dw * f) / (W - dw));
  }
  function clamp01(x) { return Math.max(0, Math.min(1, x)); }
  function setTrackStatus(key, vars) {
    const st = $("tr-status"); st.hidden = !key; if (key) st.textContent = tf(key, vars || {});
    trackChipMsg = key === "tr.none" ? "tc.none" : key === "tr.fail" ? "tc.fail" : null;
    updateTrackChip(vars && vars.p);
  }
  function updateTrackUI() {
    const box = $("tr-box"); if (!box) return;
    const show = kind === "video" && !isVertical() && !isTall() && mode === "crop"; // following sideways only helps wide videos
    box.hidden = !show;
    $("tr-run").hidden = !!track || !!trackBusy;
    $("tr-off").hidden = !track;
    $("tr-cancel").hidden = !trackBusy;
    updateTrackChip();
  }
  function stopTrack(msgKey) {
    track = null; trackBusy = 0;
    $("tr-progress").hidden = true;
    setTrackStatus(msgKey || null);
    updateTrackUI(); preview(); updateSummaries();
  }
  async function runTrack() {
    const v = $("vz-video");
    if (trackBusy || exporting || kind !== "video" || !v.duration) return;
    const id = trackBusy = Date.now();
    updateTrackUI();
    const pr = $("tr-progress");
    pr.hidden = false; pr.firstElementChild.style.width = "0%";
    setTrackStatus("tr.loading");
    try {
      await Reframe.loadDetector();
      if (trackBusy !== id) return;
      const res = await Reframe.analyze(objectUrl, v.duration, p => {
        if (trackBusy !== id) return;
        pr.firstElementChild.style.width = Math.round(p * 100) + "%";
        setTrackStatus("tr.working", { p: Math.round(p * 100) });
      }, () => trackBusy !== id);
      if (trackBusy !== id) return;
      const found = res.scenes.some(sc => sc.pts.some(p => p.f != null));
      trackBusy = 0; pr.hidden = true;
      if (!found) { track = null; setTrackStatus("tr.none"); }
      else { track = res; setTrackStatus("tr.done"); }
    } catch (e) {
      if (trackBusy !== id) return;
      console.warn(e);
      trackBusy = 0; pr.hidden = true; track = null;
      setTrackStatus("tr.fail");
    }
    updateTrackUI(); preview(); updateSummaries();
  }
  function bindTrack() {
    $("tr-run").addEventListener("click", runTrack);
    $("tr-off").addEventListener("click", () => stopTrack("tr.offMsg"));
    $("tr-cancel").addEventListener("click", () => stopTrack(null));
  }

  function setMode(m) {
    mode = m;
    document.querySelectorAll("#vz-mode .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
    const hint = $("vz-mode-hint");
    hint.dataset.i18n = m === "crop" ? "rf.cropHint" : "rf.blurHint";
    hint.textContent = t(hint.dataset.i18n);
    posX = posY = 0.5;
    updateTrackUI();
    preview();
    updateSummaries();
  }
  function setPlatform(p) {
    platform = p;
    document.querySelectorAll("#vz-platform .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.p === p));
    renderOverlay();
    updateSummaries();
  }

  // ---------- export ----------
  function pickMime() {
    if (typeof MediaRecorder === "undefined") return null;
    // H.264 first (accepted everywhere); AAC audio where available, else Opus.
    return [
      "video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.4D401F,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4;codecs=avc1,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01F,opus", "video/mp4;codecs=avc1,opus", "video/mp4",
      "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"
    ].find(tp => MediaRecorder.isTypeSupported(tp)) || null;
  }
  function audioTrack(v) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioSource = audioCtx.createMediaElementSource(v);
        audioDest = audioCtx.createMediaStreamDestination();
        audioGain = audioCtx.createGain(); audioGain.gain.value = soundLevel;
        audioSource.connect(audioGain);
        audioGain.connect(audioDest);
        audioGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioDest.stream.getAudioTracks()[0] || null;
    } catch (e) { return null; }
  }
  function trimRange(v) {
    const start = Math.max(0, parseFloat($("vz-start").value) || 0);
    let end = parseFloat($("vz-end").value) || 0;
    if (!end || end > v.duration) end = v.duration;
    return { start: Math.min(start, Math.max(0, end - 0.1)), end };
  }

  // ---------- clips (split one video into several files) ----------
  const clips = []; // { start, end }
  let clipMode = "split"; // "split" = one file per clip, "join" = one file with all clips in order

  function fmtClip(sec) { const m = Math.floor(sec / 60); return `${m}:${(sec % 60).toFixed(1).padStart(4, "0")}`; }

  const CLIP_COLORS = ["#f472b6", "#facc15", "#34d399", "#60a5fa", "#fb923c", "#a78bfa", "#f87171", "#2dd4bf"];
  const clipColor = i => CLIP_COLORS[i % CLIP_COLORS.length];

  function renderClips() {
    const list = $("vz-clips"), v = $("vz-video");
    list.innerHTML = "";
    clips.forEach((c, i) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="clip-no" style="background:${clipColor(i)}">${i + 1}</span><span class="clip-time">${fmtClip(c.start)} – ${fmtClip(c.end)}</span>`
        + `<span class="clip-len">${(c.end - c.start).toFixed(1)}s</span>`
        + `<button type="button" class="clip-btn" data-act="play" aria-label="Preview">▶</button>`
        + `<button type="button" class="clip-btn" data-act="del" aria-label="Remove">✕</button>`;
      li.querySelector('[data-act="play"]').addEventListener("click", () => playRange(c.start, c.end));
      li.querySelector('[data-act="del"]').addEventListener("click", () => { clips.splice(i, 1); renderClips(); });
      list.appendChild(li);
    });
    $("vz-clips-empty").hidden = clips.length > 0;
    updateCutAdd();
    $("vz-clip-mode-row").hidden = clips.length < 2;
    // timeline
    const bar = $("vz-timeline");
    bar.querySelectorAll(".tl-clip").forEach(n => n.remove());
    if (v.duration) {
      clips.forEach((c, i) => {
        const d = document.createElement("div");
        d.className = "tl-clip";
        d.style.setProperty("--cc", clipColor(i));
        d.style.left = (c.start / v.duration) * 100 + "%";
        d.style.width = ((c.end - c.start) / v.duration) * 100 + "%";
        d.textContent = i + 1;
        bar.appendChild(d);
      });
      const { start, end } = trimRange(v);
      Object.assign($("tl-sel").style, { left: (start / v.duration) * 100 + "%", width: ((end - start) / v.duration) * 100 + "%" });
      const short = s => (s < 60 ? s.toFixed(1) + "s" : fmtClip(s));
      $("tl-tag-l").textContent = short(start);
      $("tl-tag-r").textContent = short(end);
      renderRuler(v.duration);
    }
    updateExportLabel();
    updateSummaries();
  }

  // Drag the selection's handles (or its middle) on the timeline; click elsewhere to jump.
  function bindTimeline() {
    const bar = $("vz-timeline"), sel = $("tl-sel"), v = $("vz-video");
    let drag = null, seekPending = false;
    const timeAt = x => { const r = bar.getBoundingClientRect(); return Math.min(1, Math.max(0, (x - r.left) / r.width)) * v.duration; };
    const scrub = t => { // show the frame under the handle, at most once per frame
      if (seekPending) return;
      seekPending = true;
      requestAnimationFrame(() => { v.currentTime = t; seekPending = false; });
    };
    sel.addEventListener("pointerdown", e => {
      if (exporting || !v.duration) return;
      e.stopPropagation();
      sel.setPointerCapture(e.pointerId);
      const { start, end } = trimRange(v);
      drag = { what: e.target.dataset.h || "move", x0: timeAt(e.clientX), start, end };
      v.pause();
      leaveRange();
      sel.classList.add("dragging");
    });
    sel.addEventListener("pointermove", e => {
      if (!drag) return;
      const t = timeAt(e.clientX), min = 0.2, dur = v.duration;
      let { start, end } = drag;
      if (drag.what === "l") start = Math.min(t, end - min);
      else if (drag.what === "r") end = Math.max(t, start + min);
      else { const d = Math.min(Math.max(t - drag.x0, -start), dur - end); start += d; end += d; }
      start = Math.max(0, start); end = Math.min(dur, end);
      $("vz-start").value = start.toFixed(2);
      $("vz-end").value = end.toFixed(2);
      renderClips();
      scrub(drag.what === "r" ? end : start);
    });
    const stop = () => { if (drag) { drag = null; sel.classList.remove("dragging"); } };
    sel.addEventListener("pointerup", stop);
    sel.addEventListener("pointercancel", stop);
    bar.addEventListener("pointerdown", e => {
      if (exporting || !v.duration || e.target !== bar) return;
      leaveRange();
      v.currentTime = timeAt(e.clientX);
    });
  }

  // Time marks under the bar: about 5 evenly spaced, rounded to a friendly step.
  let rulerFor = null;
  function renderRuler(dur) {
    if (rulerFor === dur) return;
    rulerFor = dur;
    const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
    const step = steps.find(s => dur / s <= 6) || 600;
    const el = $("tl-ruler");
    el.innerHTML = "";
    for (let tt = 0; tt <= dur + 1e-6; tt += step) {
      const m = document.createElement("span");
      m.style.left = (tt / dur) * 100 + "%";
      m.textContent = tt < 60 ? `${+tt.toFixed(1)}s` : `${Math.floor(tt / 60)}:${String(Math.round(tt % 60)).padStart(2, "0")}`;
      el.appendChild(m);
    }
  }

  function updateTimelineHead() {
    const v = $("vz-video");
    if (v.duration) $("tl-head").style.left = (v.currentTime / v.duration) * 100 + "%";
  }

  // Preview only [start, end]: seek first, then play, looping inside the range.
  let range = null; // { start, end } while previewing a part
  let speed = 1;
  function setSpeed(r) {
    speed = r;
    const v = $("vz-video");
    v.playbackRate = r;
    v.defaultPlaybackRate = r;
    if ("preservesPitch" in v) v.preservesPitch = true; // voices keep their pitch
    document.querySelectorAll("#vz-speed button").forEach(b => b.classList.toggle("active", +b.dataset.r === r));
    updateExportLabel();
    updateSummaries();
  }
  async function playRange(start, end) {
    const v = $("vz-video");
    if (exporting) return;
    if (range && range.start === start && range.end === end && !v.paused) { v.pause(); return; } // ▶ again = stop
    v.pause();
    range = { start, end };
    v.loop = false;
    await seekTo(v, start);
    audioCtx && audioCtx.resume();
    v.play();
  }
  function keepInRange() {
    const v = $("vz-video");
    if (!range || exporting) return;
    if (v.currentTime >= range.end - 0.03 || v.ended || v.currentTime < range.start - 0.25) {
      v.currentTime = range.start;
      if (v.paused) v.play();
    }
  }
  function leaveRange() { range = null; $("vz-video").loop = true; }

  function addClip() {
    const v = $("vz-video");
    if (!v.duration) return;
    const { start, end } = trimRange(v);
    if (end - start < 0.2) return;
    clips.push({ start, end });
    // next selection spans the whole video, so both handles sit at the ends and are easy to grab
    $("vz-start").value = "0";
    $("vz-end").value = v.duration.toFixed(2);
    renderClips();
  }


  // Partner button under "Fill empty space": only when there really is empty space.
  function updateFillAff() {
    const el = $("fill-aff"); if (!el) return;
    if (!kind) { el.hidden = true; return; }
    const c = $("vz-canvas"), [dw, dh] = drawnSize(c.width, c.height);
    el.hidden = !(dw < c.width - 1 || dh < c.height - 1);
  }

  function updateExportLabel() {
    if (kind !== "video") return;
    if (clips.length >= 2 && clipMode === "join") {
      const total = clips.reduce((s, c) => s + (c.end - c.start), 0);
      $("vz-export-label").textContent = tf("clip.joinN", { n: clips.length });
      $("vz-export-sub").textContent = tf("clip.joinNSub", { s: (total / speed).toFixed(1) }) + (speed !== 1 ? " · " + tf("speed.note", { r: speed }) : "");
    } else if (clips.length) {
      $("vz-export-label").textContent = tf("clip.saveN", { n: clips.length });
      $("vz-export-sub").textContent = t("clip.saveNSub");
    } else {
      $("vz-export-label").textContent = t(isVertical() ? "vz.saveEdited" : "rf.export");
      $("vz-export-sub").textContent = t("rf.exportSub");
    }
  }

  // Record one or more [start, end] ranges into ONE file. Between ranges the recorder is
  // paused while we jump, so the jumps don't appear in the video. Returns a Blob.
  // Clean path: WebCodecs encoder + exact timestamps (fixes broken/green video on iPhone).
  // Audio is captured as raw samples while each range plays (speed and pitch already applied).
  // Seek and wait — but never forever: iPhone Safari skips "seeked" when the time doesn't change.
  function seekTo(v, t) {
    return new Promise(resolve => {
      if (Math.abs(v.currentTime - t) < 0.01 && v.readyState >= 2) { resolve(); return; }
      let done = false;
      const fin = () => { if (!done) { done = true; resolve(); } };
      v.addEventListener("seeked", fin, { once: true });
      setTimeout(fin, 2500);
      v.currentTime = t;
    });
  }
  let exportAbort = false;
  const abortErr = () => { const e = new Error("stopped"); e.name = "AbortError"; return e; };
  async function recordRangesWC(v, ctx, out, W, H, ranges, onProgress) {
    audioTrack(v); // makes sure the Web Audio graph exists
    if (!(await WcEncoder.audioOk(audioCtx ? audioCtx.sampleRate : 48000))) return null;
    const enc = await WcEncoder.create(W, H, ranges.reduce((a, r) => a + (r.end - r.start), 0) / (speed || 1));
    if (!enc) return null;
    let tap = null, sink = null, capturing = false;
    const pcm = { sampleRate: audioCtx ? audioCtx.sampleRate : 48000, channels: [[], []] };
    let heard = false;
    if (audioCtx && audioCtx.createScriptProcessor) {
      tap = audioCtx.createScriptProcessor(4096, 2, 2);
      sink = audioCtx.createGain(); sink.gain.value = 0;
      tap.onaudioprocess = e => {
        if (!capturing) return;
        const ib = e.inputBuffer;
        for (let c = 0; c < 2; c++) {
          const d = new Float32Array(ib.getChannelData(Math.min(c, ib.numberOfChannels - 1)));
          if (!heard) for (let i = 0; i < d.length; i += 64) if (d[i] !== 0) { heard = true; break; }
          pcm.channels[c].push(d);
        }
      };
      audioGain.connect(tap); tap.connect(sink); sink.connect(audioCtx.destination);
    }
    const merged = [[], []]; // per range, trimmed/padded to the exact range length
    let offset = 0;
    try {
      for (let k = 0; k < ranges.length; k++) {
        const { start, end } = ranges[k];
        const outLen = (end - start) / speed;
        v.pause();
        await seekTo(v, start);
        frameTime = start;
        drawFrame(ctx, W, H);
        enc.add(out, offset);
        pcm.channels = [[], []];
        v.playbackRate = speed;
        if (audioCtx && audioCtx.state === "suspended") await audioCtx.resume();
        await v.play();
        capturing = true;
        await new Promise(resolve => {
          let lastUi = 0;
          const draw = mediaTime => {
            frameTime = mediaTime;
            const tOut = offset + Math.min(outLen - 0.001, (mediaTime - start) / speed);
            drawFrame(ctx, W, H);
            enc.add(out, tOut);
            const nowMs = performance.now();
            if (nowMs - lastUi > 120) { lastUi = nowMs; preview(); updateTimelineHead(); onProgress(k, (mediaTime - start) / (end - start)); }
            return exportAbort || mediaTime >= end - 0.02 || v.ended;
          };
          if (hasRVFC) {
            const onFrame = (now, meta) => { if (draw(meta.mediaTime)) resolve(); else v.requestVideoFrameCallback(onFrame); };
            v.requestVideoFrameCallback(onFrame);
            v.addEventListener("ended", resolve, { once: true });
          } else {
            const tick = () => { if (draw(v.currentTime)) resolve(); else requestAnimationFrame(tick); };
            tick();
          }
        });
        capturing = false;
        v.pause();
        if (exportAbort) break;
        const need = Math.round(outLen * pcm.sampleRate);
        for (let c = 0; c < 2; c++) {
          const flat = new Float32Array(need);
          let o = 0;
          for (const d of pcm.channels[c]) { if (o >= need) break; flat.set(d.subarray(0, need - o), o); o += d.length; }
          merged[c].push(flat);
        }
        offset += outLen;
      }
    } finally {
      capturing = false;
      if (tap) { try { audioGain.disconnect(tap); tap.disconnect(); sink.disconnect(); } catch (e) {} }
    }
    frameTime = null;
    if (exportAbort) { try { enc.close(); } catch (e) {} throw abortErr(); }
    let audio = null;
    if (heard) {
      const join = arr => { const n = arr.reduce((a, x) => a + x.length, 0), r = new Float32Array(n); let o = 0; for (const x of arr) { r.set(x, o); o += x.length; } return r; };
      audio = { sampleRate: pcm.sampleRate, channels: [join(merged[0]), join(merged[1])] };
    }
    return enc.finish(offset, audio);
  }

  async function recordRanges(v, ctx, out, W, H, mime, ranges, onProgress) {
    if (typeof WcEncoder !== "undefined" && WcEncoder.supported()) {
      try {
        const blob = await recordRangesWC(v, ctx, out, W, H, ranges, onProgress);
        if (blob) return blob;
      } catch (e) { if (exportAbort || e.name === "AbortError") throw e; console.warn("WebCodecs save failed, using MediaRecorder", e); }
    }
    return recordRangesMR(v, ctx, out, W, H, mime, ranges, onProgress);
  }

  async function recordRangesMR(v, ctx, out, W, H, mime, ranges, onProgress) {
    let stream = out.captureStream(0);
    let vtrack = stream.getVideoTracks()[0];
    const manual = vtrack && typeof vtrack.requestFrame === "function";
    if (!manual) { stream = out.captureStream(30); vtrack = stream.getVideoTracks()[0]; }
    const at = audioTrack(v);
    if (at) stream.addTrack(at);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: (() => { const sec = ranges.reduce((a, r) => a + (r.end - r.start), 0) / (speed || 1); return W >= 1080 ? (sec > 180 ? 6_000_000 : 8_000_000) : (sec > 180 ? 4_000_000 : 5_000_000); })() });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });

    for (let k = 0; k < ranges.length; k++) {
      const { start, end } = ranges[k];
      v.pause();
      if (rec.state === "recording") rec.pause();
      await seekTo(v, start);
      frameTime = start;
      drawFrame(ctx, W, H);
      if (rec.state === "inactive") rec.start(500); else rec.resume();
      if (manual) vtrack.requestFrame();
      v.playbackRate = speed;
      await v.play();
      await new Promise(resolve => {
        let lastUi = 0;
        const draw = mediaTime => {
          frameTime = mediaTime;
          drawFrame(ctx, W, H);
          if (manual) vtrack.requestFrame();
          const nowMs = performance.now();
          if (nowMs - lastUi > 120) { lastUi = nowMs; preview(); updateTimelineHead(); onProgress(k, (mediaTime - start) / (end - start)); }
          return exportAbort || mediaTime >= end - 0.02 || v.ended;
        };
        if (hasRVFC) {
          const onFrame = (now, meta) => { if (draw(meta.mediaTime)) resolve(); else v.requestVideoFrameCallback(onFrame); };
          v.requestVideoFrameCallback(onFrame);
          v.addEventListener("ended", resolve, { once: true });
        } else {
          const tick = () => { if (draw(v.currentTime)) resolve(); else requestAnimationFrame(tick); };
          tick();
        }
      });
      if (exportAbort) break;
    }
    frameTime = null;
    v.pause();
    rec.stop();
    await stopped;
    stream.getVideoTracks().forEach(tr => tr.stop());
    if (exportAbort) throw abortErr();
    return new Blob(chunks, { type: mime.split(";")[0] });
  }

  async function exportOut() {
    if (exporting || !kind) return;
    if (textValue() && document.fonts) {
      try { await document.fonts.load(fontString(100), textValue()); } catch (e) {}
    }
    const status = $("vz-status");
    const W = parseInt($("vz-size").value, 10), H = Math.round(W * 16 / 9);
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const ctx = out.getContext("2d");

    if (kind === "image") {
      drawFrame(ctx, W, H);
      downloadBlob(await canvasToPng(out), `${fileName}_vertical_${W}x${H}.png`);
      status.textContent = t("rf.done");
      return;
    }

    const v = $("vz-video");
    const wc = typeof WcEncoder !== "undefined" && WcEncoder.supported();
    const mime = pickMime();
    if (!wc && (!mime || !HTMLCanvasElement.prototype.captureStream)) { status.textContent = t("rf.unsupported"); return; }
    const ranges = clips.length ? clips.slice() : [trimRange(v)];
    const total = ranges.reduce((s, r) => s + (r.end - r.start), 0);
    const extOf = b => /webm/.test(b.type) ? "webm" : "mp4";

    exporting = true;
    leaveRange();
    v.loop = false;
    renderOverlay();
    updateTextBox();
    $("vz-export").disabled = true;
    $("vz-progress").hidden = false;
    const wasMuted = v.muted;
    if (audioCtx) { try { audioGain.disconnect(audioCtx.destination); } catch (e) {} } // silent while saving
    v.muted = false;

    const join = ranges.length > 1 && clipMode === "join";
    const lens = ranges.map(r => r.end - r.start);
    const before = i => lens.slice(0, i).reduce((a, b) => a + b, 0);
    const showProgress = (i, frac, label) => {
      const p = Math.min(100, Math.round(((before(i) + frac * lens[i]) / total) * 100));
      status.textContent = label(p);
      $("vz-progress").firstElementChild.style.width = p + "%";
    };
    exportAbort = false; $("vz-stop").hidden = false;
    let stopped = false;
    try {
      if (join) {
        const blob = await recordRanges(v, ctx, out, W, H, mime, ranges, (k, frac) => showProgress(k, frac, p => tf("rf.saving", { p })));
        downloadBlob(blob, `${fileName}_highlight_${ranges.length}clips.${extOf(blob)}`);
      } else {
        for (let i = 0; i < ranges.length; i++) {
          const blob = await recordRanges(v, ctx, out, W, H, mime, [ranges[i]], (k, frac) =>
            showProgress(i, frac, p => ranges.length > 1 ? tf("clip.saving", { i: i + 1, n: ranges.length, p }) : tf("rf.saving", { p })));
          const name = ranges.length > 1 ? `${fileName}_clip${i + 1}.${extOf(blob)}` : `${fileName}_vertical_${W}x${H}.${extOf(blob)}`;
          downloadBlob(blob, name);
        }
      }
    } catch (e) {
      if (!(exportAbort || e.name === "AbortError")) { console.error(e); status.textContent = t("rf.unsupported"); }
      stopped = exportAbort;
    }

    if (audioCtx) { try { audioGain.connect(audioCtx.destination); } catch (e) {} }
    v.muted = wasMuted;
    v.loop = true;
    frameTime = null;
    if (stopped) status.textContent = t("rf.stopped");
    else if (status.textContent !== t("rf.unsupported")) status.textContent = ranges.length > 1 && !join ? tf("clip.done", { n: ranges.length }) : t("rf.done");
    $("vz-progress").hidden = true;
    $("vz-stop").hidden = true;
    $("vz-export").disabled = false;
    exporting = false; exportAbort = false;
    renderOverlay();
    updatePlayer();
    updateTextBox();
  }

  // Stop saving: the recording loop ends at its next frame and nothing is downloaded.
  const SOUND_STEPS = [1, 0.3, 0];
  function setSound(level) {
    soundLevel = level;
    if (kind === "video") audioTrack($("vz-video")); // builds the audio path if needed (inside the tap)
    if (audioGain) audioGain.gain.value = level;
    const b = $("vz-vol");
    if (b) { b.textContent = t(level === 1 ? "snd.on" : level > 0 ? "snd.low" : "snd.off"); b.classList.toggle("on", level < 1); }
  }
  function stopExport() { if (exporting) exportAbort = true; }

  // ---------- 🤖 came from ChatGPT/Claude with a link: after the video goes in, it's all set → save, or edit more? ----------
  let aiReadyShown = false;
  function showAiReady() {
    const P = window.AIPreset, sh = $("ai-ready");
    if (!P || aiReadyShown || !sh || !isPhone()) return;
    aiReadyShown = true;
    $("ai-ready-title").textContent = tf("ar.title", { src: P.src });
    const box = $("ai-ready-chips"); box.innerHTML = "";
    P.chips().forEach(c => { const i = document.createElement("i"); i.textContent = c; box.appendChild(i); });
    sh.hidden = false;
  }
  function bindAiReady() {
    if (!$("ai-ready")) return;
    $("ai-ready-save").addEventListener("click", () => { $("ai-ready").hidden = true; $("vz-tool-save").click(); });
    $("ai-ready-edit").addEventListener("click", () => { $("ai-ready").hidden = true; });
  }

  // ---------- ✍️ one sentence = edited (parsed on the device, no questions) ----------
  let pendingCmd = null;
  function runCommand(text) {
    text = String(text || "").trim();
    if (!text || typeof Command === "undefined") return;
    const v = $("vz-video"), dur = kind === "video" && v.duration ? v.duration : 0;
    if (!kind) { pendingCmd = text; showCmdResult(null, text); return; } // no video yet: do it when one is added
    const r = Command.parse(text, dur);
    const p = r.p;
    if (Object.keys(p).length) {
      applyPreset(p);
      // "fill" really fills (undo any pinch-out); "show all" shows the whole picture
      const zm = p.mode === "crop" ? 1 : p.mode === "blur" ? "whole" : p.zoom;
      if (p.mode === "crop") posX = posY = 0.5;
      const keep = { clips: p.clips, join: p.join, track: p.track, zoom: zm };
      pendingPreset = keep;
      applyPendingPreset(true);
    }
    if (r.sound !== null) setSound(r.sound);
    if (r.title) {
      titleLayers().forEach(l => layers.splice(layers.indexOf(l), 1));
      const sm = TPL_SAMPLES[0], [a, b] = r.title;
      const base = { scale: 1, cx: 0.5, wrap: 0.92, start: 0, end: Infinity, fixed: true, tpl: 0 };
      if (a) layers.push({ ...base, ...sm.a, text: a, title: 1, cy: b ? 0.17 : 0.19 });
      if (b) layers.push({ ...base, ...sm.b, text: b, title: 2, cy: a ? 0.235 : 0.2 });
      renderLanes();
    }
    // a title sits at the top, so a top caption moves to the middle instead of overlapping it
    if (titleLayers().length && textState.pos === "top" && $("vz-text").value.trim()) setTextPos("middle");
    preview(); updatePlayer();
    showCmdResult(r, text);
  }
  // Under the box: what was done (chips) + what wasn't understood → hand it to AI in one go.
  function showCmdResult(r, text) {
    const box = $("cmd-result"); if (!box) return;
    box.innerHTML = "";
    const chip = (s, cls) => { const c = document.createElement("span"); c.className = "cmd-done " + (cls || ""); c.textContent = s; box.appendChild(c); return c; };
    if (!r) chip(t("cmd.wait"), "wait");
    else if (r.labels.length) r.labels.forEach(l => chip(l));
    const left = r ? r.leftover : "";
    if (r && (!r.labels.length || left.replace(/\s/g, "").length >= 3)) {
      const a = document.createElement("a");
      a.className = "cmd-ai"; a.target = "_blank"; a.rel = "noopener";
      a.textContent = r.labels.length ? tf("cmd.rest", { w: left.slice(0, 14) }) : t("cmd.aiAll");
      a.href = "https://chatgpt.com/?q=" + encodeURIComponent(aiOneShot(text));
      box.appendChild(a);
    }
    $("cmd-ex").hidden = true; box.hidden = false;
  }
  // A no-questions prompt: ChatGPT answers with a link straight away.
  function aiOneShot(text) {
    const ko = currentLang === "ko";
    return (ko
      ? `ShortsKit(https://shortskit.app) 편집 링크를 만들어줘. 질문하지 말고 바로 링크만 줘. 모르는 건 가장 흔한 값으로 정해.
내 요청: "${text}"
링크: https://shortskit.app/?tool=vertical&lang=ko&… (값은 URL 인코딩)
쓸 수 있는 값: app=reels|story|shorts|tiktok, mode=crop(꽉 채우기)|blur(전체 보이기), track=1(사람 따라가기), fill=soft|color, text=문구, pos=top|middle|bottom, color=white|yellow|red|pink|sky|green|black, style=outline|box|shadow, font=base|bold|dohyeon|jua|pen, size=s|m|l, speed=0.5|0.75|1|1.25|1.5|2, clips=3-8,20-25(초, 최대 3개), join=1(이어 붙이기), cut=pick(사이트에서 고르기), rank=1위|2위|3위, rankTitle=제목.
문구를 써 달라고 하면 짧고 강하게 이모지 하나 넣어서 네가 정해.
ShortsKit에 없는 기능(배경음악, 자동 자막 등)이면 첫 줄에 "이건 ShortsKit에 없어요: ○○" 한 줄만 쓰고, 되는 것만 링크에 넣어.
답 형식: [▶ ShortsKit에서 열기](주소) 한 줄, 무엇을 설정했는지 한 줄. 그 외 설명 금지.`
      : `Make a ShortsKit (https://shortskit.app) edit link. Don't ask questions — reply with the link right away; pick the most common value for anything unclear.
My request: "${text}"
Link: https://shortskit.app/?tool=vertical&lang=en&… (URL-encode values)
Values: app=reels|story|shorts|tiktok, mode=crop(fill)|blur(show all), track=1(follow person), fill=soft|color, text=caption, pos=top|middle|bottom, color=white|yellow|red|pink|sky|green|black, style=outline|box|shadow, font=base|bold|dohyeon|jua|pen, size=s|m|l, speed=0.5|0.75|1|1.25|1.5|2, clips=3-8,20-25(seconds, max 3), join=1, cut=pick, rank=a|b|c, rankTitle=title.
If I ask you to write a caption, write a short punchy one with one emoji.
If something isn't a ShortsKit feature (music, auto captions…), say "ShortsKit can't do: …" in one line first, then link what it can do.
Reply: [▶ Open in ShortsKit](URL) on one line, one line on what it sets. Nothing else.`);
  }
  function bindCommand() {
    const f = $("cmd-form"); if (!f) return;
    f.addEventListener("submit", e => { e.preventDefault(); $("cmd-input").blur(); runCommand($("cmd-input").value); });
    $("cmd-input").addEventListener("input", () => { if (!$("cmd-input").value) { $("cmd-result").hidden = true; $("cmd-ex").hidden = false; } });
    $("cmd-ai-open").addEventListener("click", () => $("ai-open").click());
    document.querySelectorAll("#cmd-ex button:not(.cmd-more)").forEach(b => b.addEventListener("click", () => {
      $("cmd-input").value = b.textContent.replace(/^[^\p{L}\p{N}"“]+/u, "").trim();
      runCommand($("cmd-input").value);
    }));
  }

  // ---------- presets from a link (e.g. made by an AI assistant) ----------
  const COLOR_NAMES = { white: "#ffffff", yellow: "#FFE14D", red: "#FF4D4D", pink: "#FF7AB6", sky: "#4DD8FF", blue: "#4DD8FF", green: "#5CFF8A", black: "#111111" };
  let pendingPreset = null;
  function applyPreset(p) {
    const click = sel => { const el = document.querySelector(sel); if (el) el.click(); return !!el; };
    if (p.app) click(`#vz-platform .seg-btn[data-p="${p.app}"]`);
    if (p.mode) click(`#vz-mode .seg-btn[data-mode="${p.mode}"]`);
    if (p.fill) click(`#vz-fill .seg-btn[data-fill="${p.fill === "color" ? "color" : "soft"}"]`); // old "blur" links → blurred video
    if (p.text) { $("vz-text").value = p.text.slice(0, 200); }
    if (p.pos && TEXT_POS[p.pos]) setTextPos(p.pos);
    if (p.style) click(`#vz-text-style .seg-btn[data-style="${p.style}"]`);
    if (p.font) click(`#vz-text-font button[data-font="${p.font}"]`);
    if (p.size) click(`#vz-text-size .seg-btn[data-size="${p.size}"]`);
    if (p.color) {
      const raw = String(p.color).toLowerCase();
      const hex = COLOR_NAMES[raw] || (/^#?[0-9a-f]{6}$/.test(raw) ? "#" + raw.replace("#", "") : null);
      if (hex) {
        textState.color = hex;
        const sw = [...document.querySelectorAll("#vz-text-color button")].find(b => b.dataset.c.toLowerCase() === hex.toLowerCase());
        document.querySelectorAll("#vz-text-color button, #vz-text-color .color-custom").forEach(x => x.classList.toggle("active", x === (sw || document.querySelector("#vz-text-color .color-custom"))));
        if (!sw) $("vz-text-custom").value = hex;
      }
    }
    if (p.sound) { const lv = /^(off|0|mute)$/i.test(p.sound) ? 0 : /^(low|0\.3)$/i.test(p.sound) ? 0.3 : 1; setSound(lv); }
    if (p.speed) { const r = [0.5, 0.75, 1, 1.25, 1.5, 2].find(x => x === +p.speed); if (r) setSpeed(r); }
    if (p.rank) {
      $("rk-items").value = p.rank.split(/[|;]/).map(x => x.trim()).filter(Boolean).slice(0, 7).join("\n");
      if (p.rankTitle) $("rk-title").value = p.rankTitle.slice(0, 40);
      if (p.rankAt && !isNaN(+p.rankAt)) rankState.at = Math.max(0, +p.rankAt);
      if (p.rankGap) click(`#rk-gap .seg-btn[data-gap="${[1, 2, 3, 5].includes(+p.rankGap) ? +p.rankGap : 2}"]`);
      if (p.rankFrom) click(`#rk-from .seg-btn[data-from="${p.rankFrom === "1" || p.rankFrom === "high" ? "high" : "low"}"]`);
      if (p.rankPos) click(`#rk-pos .seg-btn[data-pos="${p.rankPos === "top" ? "top" : "middle"}"]`);
      updateRankUI();
    }
    if (p.chart) {
      $("ch-items").value = p.chart.split(/[|;]/).map(x => x.trim().replace(/:/, " ")).filter(Boolean).slice(0, 7).join("\n");
      if (p.chartTitle) $("ch-title").value = p.chartTitle.slice(0, 40);
      if (p.chartAt) chartState.times = String(p.chartAt).split(",").map(x => (x.trim() === "" || isNaN(+x) ? null : Math.max(0, +x)));
      if (p.chartPos) click(`#ch-pos .seg-btn[data-pos="${p.chartPos === "middle" ? "middle" : "top"}"]`);
      updateChartUI();
    }
    pendingPreset = { zoom: p.zoom, cut: p.cut, clips: p.clips, join: p.join, track: p.track, chart: p.chart, rank: p.rank, text: p.text, mode: p.mode, title: p.title };
    if (p.text || p.pos) $("sec-text").open = !!p.text; // show the text section when the link set text
    preview();
    updateSummaries();
  }
  // Settings that need the video's size or length are applied once it has loaded.
  function applyPendingPreset(quiet) {
    const p = pendingPreset;
    if (!p) return;
    pendingPreset = null;
    if (p.title) { // the two-line title (layers are reset when a video loads, so it goes in here)
      const [ta, tb] = String(p.title).split("|").map(x => x.trim().slice(0, 40));
      titleLayers().forEach(l => layers.splice(layers.indexOf(l), 1));
      const sm = TPL_SAMPLES[0], base = { scale: 1, cx: 0.5, wrap: 0.92, start: 0, end: Infinity, fixed: true, tpl: 0 };
      if (ta) layers.push({ ...base, ...sm.a, text: ta, title: 1, cy: tb ? 0.17 : 0.19 });
      if (tb) layers.push({ ...base, ...sm.b, text: tb, title: 2, cy: ta ? 0.235 : 0.2 });
      if (textState.pos === "top" && $("vz-text").value.trim()) setTextPos("middle");
      renderLanes(); preview();
    }
    if (p.zoom === "whole") fitWhole();
    else if (p.zoom && isFinite(+p.zoom)) setZoom(+p.zoom);
    const v = $("vz-video");
    if (p.clips && kind === "video" && v.duration) {
      clips.length = 0;
      String(p.clips).split(",").forEach(part => {
        const [a, b] = part.split("-").map(Number);
        const s0 = Math.max(0, a), e0 = Math.min(v.duration, b);
        if (isFinite(s0) && isFinite(e0) && e0 - s0 >= 0.2) clips.push({ start: s0, end: e0 }); // skip parts past the end of this video
      });
      if (p.join === "1" && clips.length > 1) document.querySelector('#vz-clip-mode .seg-btn[data-cm="join"]').click();
      renderClips();
    }
    if (p.track === "1" && kind === "video" && !isVertical() && !isTall() && mode === "crop") { $("sec-fit").open = true; runTrack(); }
    if (quiet) return;
    // Open the part the person set up in the chat, so they land right where they left off.
    const go = (p.clips || p.cut === "pick") && kind === "video" ? "vz-trim" : p.chart ? "sec-chart" : p.rank ? "sec-rank" : p.text ? "sec-text" : p.track === "1" || p.mode ? "sec-fit" : null;
    if (go && $(go)) { $(go).open = true; setTimeout(() => $(go).scrollIntoView({ behavior: "smooth", block: "nearest" }), 150); }
  }

  // ---------- loading ----------
  // Many clips open on a black frame. Show the first real picture instead (preview only;
  // saving still starts at the trim start).
  const probe = document.createElement("canvas"); probe.width = 16; probe.height = 28;
  const probeCtx = probe.getContext("2d", { willReadFrequently: true });
  function isDark(v) {
    try {
      probeCtx.drawImage(v, 0, 0, 16, 28);
      const d = probeCtx.getImageData(0, 0, 16, 28).data;
      let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      return sum / (d.length / 4) < 14;
    } catch (e) { return false; }
  }
  async function skipDarkStart(v) {
    const src = v.src;
    if (!v.duration || v.currentTime > 0 || !isDark(v)) return;
    for (const tm of [0.5, 1, 1.5, 2, 3]) {
      if (tm >= v.duration || v.src !== src || !v.paused) return;
      v.currentTime = tm;
      await new Promise(r => v.addEventListener("seeked", r, { once: true }));
      if (v.src !== src || !v.paused) return;
      if (!isDark(v)) break;
    }
    preview(); updatePlayer();
  }

  function ready() {
    posX = posY = 0.5; zoom = 1; $("vz-zoom-label").value = 100;
    $("vz-empty").hidden = true;
    $("vz-tools").hidden = false; $("vz-app-chip").hidden = false;
    document.querySelector('#vz-tools [data-sec="vz-trim"]').hidden = kind !== "video";
    $("vz-export").disabled = false;
    updateFitUI();
    preview();
    updatePlayer();
    applyPendingPreset();
    if (pendingCmd) { const c = pendingCmd; pendingCmd = null; runCommand(c); }
    showAiReady();
  }

  function loadFile(file) {
    if (!file || exporting) return;
    track = null; trackBusy = 0; if ($("tr-status")) { $("tr-status").hidden = true; $("tr-progress").hidden = true; }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    fileName = baseName(file.name);
    currentFile = file; SharedFile.file = file;
    $("vz-name").textContent = file.name;
    $("vz-status").textContent = "";
    document.querySelector("#vz-file").closest(".file-drop").classList.add("has-file");
    const v = $("vz-video");
    v.pause();
    if (file.type.startsWith("image/")) {
      kind = "image";
      $("vz-player").hidden = true;
      img = new Image();
      img.onload = ready;
      img.onerror = () => { $("vz-status").textContent = t("ex.error"); };
      img.src = objectUrl;
    } else {
      kind = "video";
      img = null;
      v.src = objectUrl;
      v.load(); // iOS Safari will not fetch data for a blob video until load() is called
      v.onloadedmetadata = () => { $("vz-start").value = 0; $("vz-end").value = v.duration.toFixed(1); clips.length = 0; layers.length = 0; mosaics.length = 0; selLayer = null; renderClips(); };
      v.onloadeddata = () => { $("vz-player").hidden = false; setSpeed(speed); ready(); skipDarkStart(v); };
      v.onerror = () => { $("vz-status").textContent = t("ex.error"); };
    }
  }

  function init() {
    const v = $("vz-video");
    $("vz-file").addEventListener("change", e => loadFile(e.target.files[0]));
    document.querySelectorAll("#vz-mode .seg-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    document.querySelectorAll("#vz-platform .seg-btn").forEach(b => b.addEventListener("click", () => setPlatform(b.dataset.p)));
    bindFraming();
    bindZoomInput();
    $("vz-text").addEventListener("input", () => { preview(); updateSummaries(); });
    $("vz-remove").addEventListener("click", removeMedia);
    bindRank();
    bindTrack();
    bindPhoneEdit();
    bindCommand();
    bindAiReady();
    $("vz-stop").addEventListener("click", stopExport);
    $("vz-vol").addEventListener("click", () => setSound(SOUND_STEPS[(SOUND_STEPS.indexOf(soundLevel) + 1) % SOUND_STEPS.length]));
    bindChart();
    document.querySelectorAll("#vz-hook-cats button").forEach(b => b.addEventListener("click", () => {
      hookCat = b.dataset.cat;
      document.querySelectorAll("#vz-hook-cats button").forEach(x => x.classList.toggle("active", x === b));
      renderHooks();
    }));
    renderHooks();
    // hand the same video to the thumbnail tab, no re-upload
    $("vz-to-thumb").addEventListener("click", () => {
      if (!currentFile) return;
      document.querySelector('.tab[data-tab="extractor"]').click(); // the tab switch brings the same video along
    });
    ["vz-start", "vz-end"].forEach(id => $(id).addEventListener("change", updateSummaries));
    // Only one section open at a time keeps the panel calm.
    document.querySelectorAll("#vz-acc details.acc").forEach(d => d.addEventListener("toggle", () => {
      if (!d.open) return;
      document.querySelectorAll("#vz-acc details.acc").forEach(o => { if (o !== d) o.open = false; });
      // Phones: bring the opened section right under the pinned preview, so each change is seen as it's made.
      if (!window.matchMedia("(max-width: 820px)").matches) return;
      setTimeout(() => {
        const pin = document.querySelector("#panel-safezone .stage-wrap");
        const pinBottom = pin && getComputedStyle(pin).position === "sticky" ? pin.getBoundingClientRect().bottom : document.querySelector(".topbar").offsetHeight;
        const top = d.getBoundingClientRect().top;
        if (Math.abs(top - pinBottom - 8) > 24) window.scrollTo({ top: Math.max(0, window.scrollY + top - pinBottom - 8), behavior: "smooth" });
      }, 60);
    }));
    // Tap an emoji to insert it where the cursor is.
    document.querySelectorAll("#vz-emoji button").forEach(b => b.addEventListener("click", () => {
      const ta = $("vz-text");
      const at = ta.selectionStart ?? ta.value.length, end = ta.selectionEnd ?? at;
      ta.value = ta.value.slice(0, at) + b.textContent + ta.value.slice(end);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = at + b.textContent.length;
      preview();
    }));
    document.querySelectorAll("#vz-text-pos .seg-btn").forEach(b => b.addEventListener("click", () => setTextPos(b.dataset.pos)));
    document.querySelectorAll("#vz-text-style .seg-btn").forEach(b => b.addEventListener("click", () => {
      textState.style = b.dataset.style;
      document.querySelectorAll("#vz-text-style .seg-btn").forEach(x => x.classList.toggle("active", x === b));
      preview();
    }));
    document.querySelectorAll("#vz-text-font button").forEach(b => b.addEventListener("click", () => {
      textState.font = b.dataset.font;
      document.querySelectorAll("#vz-text-font button").forEach(x => x.classList.toggle("active", x === b));
      preview();
    }));
    const pickColor = (c, el) => {
      textState.color = c;
      document.querySelectorAll("#vz-text-color button, #vz-text-color .color-custom").forEach(x => x.classList.toggle("active", x === el));
      preview();
    };
    document.querySelectorAll("#vz-text-color button").forEach(b => b.addEventListener("click", () => pickColor(b.dataset.c, b)));
    $("vz-text-custom").addEventListener("input", e => pickColor(e.target.value, e.target.closest(".color-custom")));
    document.querySelectorAll("#vz-text-size .seg-btn").forEach(b => b.addEventListener("click", () => {
      textState.size = b.dataset.size;
      document.querySelectorAll("#vz-text-size .seg-btn").forEach(x => x.classList.toggle("active", x === b));
      preview();
    }));
    $("vz-zoom-out").addEventListener("click", () => setZoom(zoom - 0.1));
    $("vz-zoom-in").addEventListener("click", () => setZoom(zoom + 0.1));
    $("vz-reset").addEventListener("click", () => { posX = posY = 0.5; setZoom(1); });
    $("vz-fit-all").addEventListener("click", fitWhole);
    document.querySelectorAll("#vz-fill .seg-btn").forEach(b => b.addEventListener("click", () => {
      fillStyle = b.dataset.fill;
      edgeColors = null;
      document.querySelectorAll("#vz-fill .seg-btn").forEach(x => x.classList.toggle("active", x === b));
      preview();
    }));

    $("vz-play").addEventListener("click", () => {
      if (exporting || kind !== "video") return;
      if (v.paused) { leaveRange(); audioCtx && audioCtx.resume(); v.play(); } else v.pause();
    });
    v.addEventListener("play", () => {
      if (exporting) return;
      cancelAnimationFrame(raf);
      if (hasRVFC) v.requestVideoFrameCallback(frameLoop);
      else raf = requestAnimationFrame(loop);
    });
    v.addEventListener("pause", () => { frameTime = null; });
    v.addEventListener("pause", updatePlayer);
    v.addEventListener("seeked", () => { if (!exporting) { preview(); updatePlayer(); } });
    $("vz-seek").addEventListener("input", e => { if (!exporting && v.duration) v.currentTime = (e.target.value / 1000) * v.duration; });
    bindTimeline();
    $("vz-add-clip").addEventListener("click", addClip);
    document.querySelectorAll("#vz-speed button").forEach(b => b.addEventListener("click", () => setSpeed(+b.dataset.r)));
    document.querySelectorAll("#vz-clip-mode .seg-btn").forEach(b => b.addEventListener("click", () => {
      clipMode = b.dataset.cm;
      document.querySelectorAll("#vz-clip-mode .seg-btn").forEach(x => x.classList.toggle("active", x === b));
      updateExportLabel();
    }));
    $("vz-play-sel").addEventListener("click", () => { const r = trimRange(v); playRange(r.start, r.end); });

    v.addEventListener("timeupdate", updateTimelineHead);
    $("vz-export").addEventListener("click", exportOut);
    document.addEventListener("langchange", () => { renderOverlay(); setMode(mode); updateFitUI(); updateTextBox(); updateSummaries(); renderHooks(); });
    setMode("crop");
    setPlatform("reels");
  }
  return { init, loadFile, applyPreset, file: () => currentFile };
})();
