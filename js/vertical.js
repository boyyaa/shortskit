// Vertical Check & Convert:
// - 9:16 video/image  → preview under realistic app UI (check only)
// - other aspect      → fit to 9:16 (crop or blurred background), then save as video/PNG
const Vertical = (() => {
  const $ = id => document.getElementById(id);
  let objectUrl = null, fileName = "video", kind = null, img = null;
  let mode = "crop", platform = "reels", exporting = false, raf = 0;
  let posX = 0.5, posY = 0.5, zoom = 1; // framing chosen by dragging / wheel
  let audioCtx = null, audioDest = null, audioSource = null;

  const media = () => (kind === "image" ? img : $("vz-video"));
  const dims = () => {
    const m = media();
    if (!m) return [0, 0];
    return kind === "image" ? [m.naturalWidth, m.naturalHeight] : [m.videoWidth, m.videoHeight];
  };
  const isVertical = () => { const [w, h] = dims(); return w && h && Math.abs(w / h - 9 / 16) < 0.02; };

  // ---------- drawing ----------
  function blurredBackground(ctx, m, vw, vh, W, H) {
    const sb = Math.max(W / vw, H / vh);
    const bw = vw * sb, bh = vh * sb;
    ctx.save();
    ctx.filter = `blur(${Math.round(W / 22)}px) brightness(0.7)`;
    ctx.drawImage(m, (W - bw) / 2, (H - bh) / 2, bw, bh);
    ctx.restore();
  }

  function drawFrame(ctx, W, H) {
    const m = media();
    const [vw, vh] = dims();
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (!vw || !vh) return;
    const z = zoom * effectFactor();
    if (isVertical() || mode === "crop") {
      const s = Math.max(W / vw, H / vh) * z;
      const dw = vw * s, dh = vh * s;
      if (dw < W - 0.5 || dh < H - 0.5) blurredBackground(ctx, m, vw, vh, W, H); // zoomed out below "fill"
      ctx.drawImage(m, (W - dw) * posX, (H - dh) * posY, dw, dh);
    } else {
      blurredBackground(ctx, m, vw, vh, W, H);
      const s = Math.min(W / vw, H / vh) * z;
      const dw = vw * s, dh = vh * s;
      const px = Math.abs(dw - W) > 0.5 ? posX : 0.5, py = Math.abs(dh - H) > 0.5 ? posY : 0.5;
      ctx.drawImage(m, (W - dw) * px, (H - dh) * py, dw, dh);
    }
  }
  // Slow zoom effect over the trimmed range: "in" goes 1 → 1.15, "out" goes 1.15 → 1.
  function effectFactor() {
    const fx = $("vz-effect").value;
    if (fx === "none" || kind !== "video") return 1;
    const v = $("vz-video");
    if (!v.duration) return 1;
    const { start, end } = trimRange(v);
    const p = Math.min(1, Math.max(0, (v.currentTime - start) / Math.max(0.1, end - start)));
    const e = p * p * (3 - 2 * p); // smooth start and stop
    return fx === "in" ? 1 + 0.15 * e : 1.15 - 0.15 * e;
  }

  function preview() { const c = $("vz-canvas"); drawFrame(c.getContext("2d"), c.width, c.height); }
  function loop() {
    preview(); updatePlayer();
    const v = $("vz-video");
    if (!v.paused && !v.ended) raf = requestAnimationFrame(loop);
  }

  // ---------- drag to reposition, wheel / pinch to zoom ----------
  const canFrame = () => kind && !exporting;
  function drawnSize(W, H) {
    const [vw, vh] = dims();
    const s = (mode === "crop" || isVertical() ? Math.max(W / vw, H / vh) : Math.min(W / vw, H / vh)) * zoom;
    return [vw * s, vh * s];
  }
  function setZoom(z) {
    zoom = Math.min(3, Math.max(0.5, z));
    $("vz-zoom-label").textContent = Math.round(zoom * 100) + "%";
    preview();
  }
  function bindFraming() {
    const stage = $("vz-stage"), c = $("vz-canvas");
    const pointers = new Map();
    let start = null, pinch0 = 0, zoom0 = 1;
    stage.addEventListener("pointerdown", e => {
      if (!canFrame()) return;
      $("vz-bubble").hidden = true;
      stage.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) start = { x: e.clientX, y: e.clientY, px: posX, py: posY };
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = zoom;
      }
      stage.classList.add("dragging-frame");
    });
    stage.addEventListener("pointermove", e => {
      if (!pointers.has(e.pointerId) || !canFrame()) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        setZoom(zoom0 * Math.hypot(a.x - b.x, a.y - b.y) / (pinch0 || 1));
        return;
      }
      if (!start) return;
      const W = c.width, H = c.height, k = W / c.getBoundingClientRect().width;
      const [dw, dh] = drawnSize(W, H);
      // Moving the pointer right moves the picture right.
      // Works both when the picture overflows (zoomed in) and when it's smaller (zoomed out).
      if (Math.abs(W - dw) > 0.5) posX = Math.min(1, Math.max(0, start.px + ((e.clientX - start.x) * k) / (W - dw)));
      if (Math.abs(H - dh) > 0.5) posY = Math.min(1, Math.max(0, start.py + ((e.clientY - start.y) * k) / (H - dh)));
      preview();
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (pointers.size === 0) { start = null; stage.classList.remove("dragging-frame"); }
      else { const p = [...pointers.values()][0]; start = { x: p.x, y: p.y, px: posX, py: posY }; }
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("wheel", e => {
      if (!canFrame()) return;
      e.preventDefault();
      setZoom(zoom * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
    stage.addEventListener("dblclick", () => { if (canFrame()) { posX = posY = 0.5; setZoom(1); } });
  }

  // ---------- overlay ----------
  function renderOverlay() {
    Overlay.render($("vz-overlays"), {
      platform,
      showGrid: $("vz-grid").checked,
      showBoxes: $("vz-boxes").checked,
      strength: exporting ? 0 : parseFloat($("vz-strength").value)
    });
  }

  // ---------- player ----------
  function updatePlayer() {
    const v = $("vz-video");
    if (kind !== "video" || !v.duration) return;
    $("vz-seek").value = Math.round((v.currentTime / v.duration) * 1000);
    $("vz-time").textContent = fmtTime(v.currentTime).replace(/\.\d+$/, "");
    $("vz-play").textContent = v.paused ? "▶" : "❚❚";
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
    $("vz-fit-ph").hidden = !!w;
    if (!w) { info.hidden = true; $("vz-fit").hidden = true; return; }
    info.hidden = false;
    $("vz-fit").hidden = false;
    $("vz-stage").classList.add("can-frame");
    $("vz-trim").hidden = kind !== "video";
    $("vz-effect-row").hidden = kind !== "video";
    const vertical = isVertical();
    $("vz-mode").hidden = vertical;
    $("vz-mode-hint").hidden = vertical;
    $("vz-fit-title").textContent = t(vertical ? "vz.editTitle" : "vz.fitTitle");
    $("vz-export-label").textContent = t(kind === "image" ? "vz.saveImage" : (vertical ? "vz.saveEdited" : "rf.export"));
    $("vz-export-sub").textContent = kind === "image" ? "PNG · 1080 × 1920" : t("rf.exportSub");
    if (vertical) {
      info.className = "badge ok";
      info.textContent = t("vz.isVertical");
      bubble.hidden = true;
    } else {
      info.className = "badge warn";
      info.textContent = tf("vz.notVertical", { r: ratioLabel(w, h) });
      bubble.hidden = false;
      clearTimeout(updateFitUI.timer);
      updateFitUI.timer = setTimeout(() => { bubble.hidden = true; }, 5000);
    }
  }


  function setMode(m) {
    mode = m;
    document.querySelectorAll("#vz-mode .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
    const hint = $("vz-mode-hint");
    hint.dataset.i18n = m === "crop" ? "rf.cropHint" : "rf.blurHint";
    hint.textContent = t(hint.dataset.i18n);
    posX = posY = 0.5;
    preview();
  }
  function setPlatform(p) {
    platform = p;
    document.querySelectorAll("#vz-platform .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.p === p));
    renderOverlay();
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
        audioSource.connect(audioDest);
        audioSource.connect(audioCtx.destination);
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

  async function exportOut() {
    if (exporting || !kind) return;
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
    const mime = pickMime();
    if (!mime || !HTMLCanvasElement.prototype.captureStream) { status.textContent = t("rf.unsupported"); return; }
    const { start, end } = trimRange(v);
    exporting = true;
    renderOverlay();
    $("vz-export").disabled = true;
    $("vz-progress").hidden = false;
    v.pause();
    v.currentTime = start;
    await new Promise(r => v.addEventListener("seeked", r, { once: true }));

    const stream = out.captureStream(30);
    const at = audioTrack(v);
    if (at) stream.addTrack(at);
    const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: W >= 1080 ? 10_000_000 : 6_000_000 });
    const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    const wasMuted = v.muted;
    if (audioCtx) audioSource.disconnect(audioCtx.destination);
    v.muted = false;
    rec.start(500);
    await v.play();
    await new Promise(resolve => {
      const tick = () => {
        drawFrame(ctx, W, H);
        preview();
        const p = Math.min(100, Math.round(((v.currentTime - start) / (end - start)) * 100));
        status.textContent = tf("rf.saving", { p });
        $("vz-progress").firstElementChild.style.width = p + "%";
        if (v.currentTime >= end - 0.02 || v.ended) return resolve();
        requestAnimationFrame(tick);
      };
      tick();
    });
    v.pause();
    rec.stop();
    await stopped;
    if (audioCtx) audioSource.connect(audioCtx.destination);
    v.muted = wasMuted;
    const ext = mime.startsWith("video/mp4") ? "mp4" : "webm";
    downloadBlob(new Blob(chunks, { type: mime.split(";")[0] }), `${fileName}_vertical_${W}x${H}.${ext}`);
    status.textContent = t("rf.done");
    $("vz-progress").hidden = true;
    $("vz-export").disabled = false;
    exporting = false;
    renderOverlay();
    updatePlayer();
  }

  // ---------- loading ----------
  function ready() {
    posX = posY = 0.5; zoom = 1; $("vz-zoom-label").textContent = "100%";
    $("vz-empty").hidden = true;
    $("vz-export").disabled = false;
    updateFitUI();
    preview();
    updatePlayer();
  }

  function loadFile(file) {
    if (!file || exporting) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    fileName = baseName(file.name);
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
      v.onloadedmetadata = () => { $("vz-start").value = 0; $("vz-end").value = v.duration.toFixed(1); };
      v.onloadeddata = () => { $("vz-player").hidden = false; ready(); };
      v.onerror = () => { $("vz-status").textContent = t("ex.error"); };
    }
  }

  function init() {
    const v = $("vz-video");
    $("vz-file").addEventListener("change", e => loadFile(e.target.files[0]));
    document.querySelectorAll("#vz-mode .seg-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    document.querySelectorAll("#vz-platform .seg-btn").forEach(b => b.addEventListener("click", () => setPlatform(b.dataset.p)));
    bindFraming();
    $("vz-zoom-out").addEventListener("click", () => setZoom(zoom - 0.1));
    $("vz-zoom-in").addEventListener("click", () => setZoom(zoom + 0.1));
    $("vz-reset").addEventListener("click", () => { posX = posY = 0.5; setZoom(1); });
    ["vz-grid", "vz-boxes"].forEach(id => $(id).addEventListener("change", renderOverlay));
    $("vz-effect").addEventListener("change", () => { const v = $("vz-video"); if (v.duration) v.currentTime = trimRange(v).start; preview(); });
    ["vz-start", "vz-end"].forEach(id => $(id).addEventListener("change", preview));
    $("vz-strength").addEventListener("input", renderOverlay);
    $("vz-play").addEventListener("click", () => {
      if (exporting || kind !== "video") return;
      if (v.paused) { audioCtx && audioCtx.resume(); v.play(); } else v.pause();
    });
    v.addEventListener("play", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });
    v.addEventListener("pause", updatePlayer);
    v.addEventListener("seeked", () => { if (!exporting) { preview(); updatePlayer(); } });
    $("vz-seek").addEventListener("input", e => { if (!exporting && v.duration) v.currentTime = (e.target.value / 1000) * v.duration; });
    $("vz-set-start").addEventListener("click", () => { $("vz-start").value = v.currentTime.toFixed(1); });
    $("vz-set-end").addEventListener("click", () => { $("vz-end").value = v.currentTime.toFixed(1); });
    $("vz-export").addEventListener("click", exportOut);
    document.addEventListener("langchange", () => { renderOverlay(); setMode(mode); updateFitUI(); });
    setMode("crop");
    setPlatform("reels");
  }
  return { init, loadFile };
})();
