// Video Screenshot: lay out a scene every N seconds as a gallery; tap to pick, ⬇ to save one,
// save selected / save all (ZIP). Full-quality frames are re-captured from the video at save time.
const Extractor = (() => {
  const $ = id => document.getElementById(id);
  // keep the page fast on long videos (phones have less memory)
  const MAX_THUMBS = (typeof IS_TOUCH !== "undefined" && IS_TOUCH) ? 90 : 150;
  let objectUrl = null, fileName = "video", busy = false, interval = 0.5, buildId = 0;
  let scenes = []; // { t, url, selected, el }
  let preferred = null; // interval asked for by a preset link

  function seek(video, time) {
    return new Promise((resolve, reject) => {
      const done = () => { video.removeEventListener("seeked", done); video.removeEventListener("error", fail); resolve(); };
      const fail = () => { video.removeEventListener("seeked", done); reject(new Error("seek failed")); };
      video.addEventListener("seeked", done);
      video.addEventListener("error", fail);
      video.currentTime = Math.max(0, Math.min(time, video.duration));
    });
  }
  const lastTime = v => Math.max(0, v.duration - 0.05);
  const stamp = sec => sec.toFixed(1).replace(".", "s") ; // 12.5 → "12s5"
  const label = sec => (sec < 60 ? sec.toFixed(1) + "s" : `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`);

  function fullFrame(v, type = "image/png", q) {
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    return new Promise(r => c.toBlob(r, type, q));
  }

  function status(text) { $("ex-status").textContent = text || ""; }
  function progress(frac) {
    const p = $("ex-progress");
    p.hidden = frac === null;
    if (frac !== null) p.firstElementChild.style.width = Math.round(frac * 100) + "%";
  }

  function updateButtons() {
    const n = scenes.filter(s => s.selected).length;
    const sel = $("ex-save-sel");
    sel.disabled = n === 0 || busy;
    $("ex-save-sel-label").textContent = n ? tf("ex2.saveSel", { n }) : t("ex2.saveSel0");
    $("ex-save-all-label").textContent = tf("ex2.saveAll", { n: scenes.length });
    $("ex-save-all").disabled = !scenes.length || busy;
    $("ex-last").disabled = busy;
  }

  // Choose the smallest of the offered gaps that keeps the gallery under MAX_THUMBS.
  function autoInterval(dur) {
    const opts = [0.5, 1, 2, 5];
    return opts.find(s => dur / s <= MAX_THUMBS) || Math.ceil(dur / MAX_THUMBS);
  }
  function setIntervalBtn(s) {
    document.querySelectorAll("#ex-interval .seg-btn").forEach(b => b.classList.toggle("active", +b.dataset.s === s));
  }

  async function buildGallery() {
    const v = $("ex-video");
    if (!v.duration) return;
    const id = ++buildId;
    scenes.forEach(s => URL.revokeObjectURL(s.url));
    scenes = [];
    const box = $("ex-thumbs");
    box.innerHTML = "";
    const times = [];
    for (let tt = 0; tt < v.duration - 0.05; tt += interval) times.push(+tt.toFixed(2));
    if (!times.length || lastTime(v) - times[times.length - 1] > interval / 2) times.push(lastTime(v));
    const capped = times.slice(0, MAX_THUMBS);
    $("ex-count").textContent = tf("ex2.count", { n: capped.length, s: interval });
    const tw = 240, th = Math.round(tw * v.videoHeight / v.videoWidth);
    const c = document.createElement("canvas");
    c.width = tw; c.height = th;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    $("ex-recs").hidden = true;
    const faceDetector = ("FaceDetector" in window) ? (() => { try { return new window.FaceDetector({ fastMode: true, maxDetectedFaces: 3 }); } catch (e) { return null; } })() : null;
    busy = true; updateButtons();
    for (let i = 0; i < capped.length; i++) {
      if (id !== buildId) return; // a newer build started (interval changed / new file)
      await seek(v, capped[i]);
      ctx.drawImage(v, 0, 0, tw, th);
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.8));
      const scene = { t: capped[i], url: URL.createObjectURL(blob), selected: false, m: analyze(ctx, tw, th) };
      if (faceDetector) {
        try {
          const faces = await faceDetector.detect(c);
          scene.m.face = faces.reduce((a, f) => Math.max(a, (f.boundingBox.width * f.boundingBox.height) / (tw * th)), 0);
        } catch (e) { /* face detection not available on this device */ }
      }
      scene.el = makeTile(scene, i);
      box.appendChild(scene.el);
      scenes.push(scene);
      status(tf("ex2.making", { i: i + 1, n: capped.length }));
      progress((i + 1) / capped.length);
    }
    busy = false;
    status("");
    progress(null);
    updateButtons();
    recommend(v.duration);
  }

  // ---------- thumbnail recommendations (all on-device, no AI server) ----------
  // Sharpness = variance of a Laplacian; exposure = closeness of mean brightness to mid-grey;
  // contrast = brightness spread; "safe" = share of detail inside the middle 75% of the height,
  // i.e. what survives Instagram/TikTok's 3:4 profile-grid crop.
  function analyze(ctx, w, h) {
    const d = ctx.getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    let sum = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) { const y = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255; g[p] = y; sum += y; }
    const mean = sum / g.length;
    let varSum = 0;
    for (let p = 0; p < g.length; p++) varSum += (g[p] - mean) ** 2;
    let lapSum = 0, lapSq = 0, n = 0, mid = 0, all = 0;
    const top = Math.floor(h * 0.125), bottom = Math.ceil(h * 0.875);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const lap = 4 * g[p] - g[p - 1] - g[p + 1] - g[p - w] - g[p + w];
        lapSum += lap; lapSq += lap * lap; n++;
        const e = Math.abs(lap);
        all += e;
        if (y >= top && y < bottom) mid += e;
      }
    }
    const lapMean = lapSum / n;
    return { sharp: lapSq / n - lapMean * lapMean, mean, contrast: Math.sqrt(varSum / g.length), safe: all ? mid / all : 0, face: 0 };
  }

  function recommend(dur) {
    if (scenes.length < 3) { $("ex-recs").hidden = true; return; }
    const maxSharp = Math.max(...scenes.map(s => s.m.sharp)) || 1;
    const maxContrast = Math.max(...scenes.map(s => s.m.contrast)) || 1;
    scenes.forEach(s => {
      const m = s.m;
      const parts = {
        sharp: m.sharp / maxSharp,
        bright: 1 - Math.min(1, Math.abs(m.mean - 0.5) / 0.35),
        contrast: m.contrast / maxContrast,
        safe: Math.min(1, Math.max(0, (m.safe - 0.6) / 0.35)),
        face: Math.min(1, m.face * 6)
      };
      s.score = 0.4 * parts.sharp + 0.2 * parts.bright + 0.15 * parts.contrast + 0.15 * parts.safe + 0.25 * parts.face;
      // the reason we show is whichever quality stands out most for this scene
      s.why = Object.entries(parts).filter(([k]) => k !== "face" || m.face > 0.03).sort((a, b) => b[1] - a[1])[0][0];
    });
    // best three, spread out in time so they aren't near-identical frames
    const gap = Math.max(1, dur * 0.08), picks = [];
    for (const s of [...scenes].sort((a, b) => b.score - a.score)) {
      if (picks.every(p => Math.abs(p.t - s.t) >= gap)) picks.push(s);
      if (picks.length === 3) break;
    }
    scenes.forEach(s => s.el.classList.toggle("rec", picks.includes(s)));
    const row = $("ex-recs-row");
    row.innerHTML = "";
    picks.sort((a, b) => a.t - b.t).forEach(s => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ex-rec";
      card.innerHTML = `<img alt="" src="${s.url}"><span class="ex-rec-time">${label(s.t)}</span><span class="ex-rec-why" data-why="${s.why}">${t("rec." + s.why)}</span>`;
      card.addEventListener("click", () => showCover(s, card));
      row.appendChild(card);
    });
    $("ex-recs").hidden = false;
    $("ex-cover").hidden = true;
  }

  let coverScene = null;
  function showCover(s, card) {
    coverScene = s;
    document.querySelectorAll(".ex-rec").forEach(c => c.classList.toggle("active", c === card));
    $("ex-cover-a").src = s.url;
    $("ex-cover-b").src = s.url;
    $("ex-cover-time").textContent = label(s.t);
    $("ex-cover-why").textContent = t("rec." + s.why);
    $("ex-cover").hidden = false;
  }

  function makeTile(scene) {
    const d = document.createElement("div");
    d.className = "ex-tile";
    d.innerHTML = `<img alt="" src="${scene.url}"><span class="ex-time">${label(scene.t)}</span>`
      + `<span class="ex-check">✓</span>`
      + `<button type="button" class="ex-dl" title="${t("ex2.saveOne")}" aria-label="${t("ex2.saveOne")}">⬇</button>`;
    d.addEventListener("click", e => {
      if (e.target.closest(".ex-dl")) return;
      scene.selected = !scene.selected;
      d.classList.toggle("selected", scene.selected);
      updateButtons();
    });
    d.querySelector(".ex-dl").addEventListener("click", () => run(() => saveOne(scene.t)));
    return d;
  }

  async function run(task) {
    if (busy) return;
    busy = true; updateButtons();
    $("ex-video").pause();
    try { await task(); status(t("ex.done")); }
    catch (e) { console.error(e); status(t("ex.error")); }
    finally { busy = false; progress(null); updateButtons(); }
  }

  async function saveOne(time) {
    const v = $("ex-video");
    await seek(v, time);
    downloadBlob(await fullFrame(v), `${fileName}_${stamp(time)}.png`);
  }

  async function saveMany(list) {
    if (list.length === 1) return saveOne(list[0].t);
    const v = $("ex-video"), files = [], blobs = [];
    const digits = String(list.length).length;
    for (let i = 0; i < list.length; i++) {
      await seek(v, list[i].t);
      const blob = await fullFrame(v, "image/jpeg", 0.95);
      const name = `${fileName}_${String(i + 1).padStart(digits, "0")}_${stamp(list[i].t)}.jpg`;
      blobs.push({ blob, name });
      files.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
      status(tf("ex.progress", { i: i + 1, n: list.length }));
      progress((i + 1) / list.length);
    }
    // Phones: straight to Photos through the share sheet; computers (or if sharing isn't possible): one ZIP.
    if (ShareSave.offerMany(blobs)) return;
    downloadBlob(makeZip(files), `${fileName}_${list.length}scenes.zip`);
  }

  function removeVideo() {
    if (SharedFile.file === currentFile) SharedFile.file = null;
    currentFile = null;
    buildId++; // stop any gallery still being laid out
    busy = false;
    scenes.forEach(s => URL.revokeObjectURL(s.url));
    scenes = [];
    $("ex-thumbs").innerHTML = "";
    $("ex-recs").hidden = true;
    const v = $("ex-video");
    v.pause(); v.removeAttribute("src"); v.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    $("ex-file").value = "";
    $("ex-drop").hidden = false;
    $("ex-filebar").hidden = true;
    $("ex-tools").hidden = true;
    $("ex-ph").hidden = false;
    $("ex-empty").hidden = false;
    $("ex-gallery").hidden = true;
    status(""); progress(null);
    updateButtons();
  }

  let currentFile = null;
  function loadFile(file) {
    if (!file) return;
    currentFile = file; SharedFile.file = file;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    fileName = baseName(file.name);
    const v = $("ex-video");
    status("");
    v.src = objectUrl;
    v.load();
    $("ex-name").textContent = file.name;
    v.onloadeddata = () => {
      $("ex-drop").hidden = true;
      $("ex-filebar").hidden = false;
      $("ex-tools").hidden = false;
      $("ex-ph").hidden = true;
      $("ex-empty").hidden = true;
      $("ex-gallery").hidden = false;
      interval = preferred && v.duration / preferred <= MAX_THUMBS ? preferred : autoInterval(v.duration);
      setIntervalBtn(interval);
      buildGallery();
    };
    v.onerror = () => status(t("ex.error"));
  }

  function init() {
    $("ex-file").addEventListener("change", e => loadFile(e.target.files[0]));
    document.querySelectorAll("#ex-interval .seg-btn").forEach(b => b.addEventListener("click", () => {
      interval = +b.dataset.s;
      setIntervalBtn(interval);
      busy = false;
      buildGallery();
    }));
    $("ex-save-sel").addEventListener("click", () => run(() => saveMany(scenes.filter(s => s.selected))));
    $("ex-save-all").addEventListener("click", () => run(() => saveMany(scenes)));
    $("ex-last").addEventListener("click", () => run(() => { const v = $("ex-video"); return saveOne(lastTime(v)); }));
    $("ex-select-all").addEventListener("click", () => { scenes.forEach(s => { s.selected = true; s.el.classList.add("selected"); }); updateButtons(); });
    $("ex-remove").addEventListener("click", removeVideo);
    $("ex-cover-save").addEventListener("click", () => { if (coverScene) run(() => saveOne(coverScene.t)); });
    $("ex-select-none").addEventListener("click", () => { scenes.forEach(s => { s.selected = false; s.el.classList.remove("selected"); }); updateButtons(); });
    document.addEventListener("langchange", () => {
      updateButtons();
      const v = $("ex-video");
      if (scenes.length) $("ex-count").textContent = tf("ex2.count", { n: scenes.length, s: interval });
      document.querySelectorAll(".ex-dl").forEach(b => { b.title = t("ex2.saveOne"); });
      document.querySelectorAll(".ex-rec-why").forEach(el => { el.textContent = t("rec." + el.dataset.why); });
      if (coverScene) $("ex-cover-why").textContent = t("rec." + coverScene.why);
      if (v.duration === undefined) return;
    });
  }
  function setPreferredInterval(s) { if ([0.5, 1, 2, 5].includes(+s)) { preferred = +s; setIntervalBtn(preferred); } }
  return { init, loadFile, setPreferredInterval, file: () => currentFile };
})();
