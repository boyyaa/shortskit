// Make it Vertical: reframe any video to 9:16 and save it as a video file, all in the browser.
const Reframe = (() => {
  const $ = id => document.getElementById(id);
  let objectUrl = null;
  let fileName = "video";
  let mode = "crop";
  let exporting = false;
  let audioCtx = null, audioDest = null, audioSource = null;
  let raf = 0;

  // ---------- drawing ----------
  function drawFrame(ctx, W, H) {
    const v = $("rf-video");
    const vw = v.videoWidth, vh = v.videoHeight;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (!vw || !vh) return;
    const zoom = parseFloat($("rf-zoom").value) || 1;
    const pos = parseFloat($("rf-pos").value) / 100;

    if (mode === "crop") {
      // Cover the frame, then slide the visible window along the overflowing axis.
      const s = Math.max(W / vw, H / vh) * zoom;
      const dw = vw * s, dh = vh * s;
      const dx = (W - dw) * pos;
      const dy = (H - dh) * (dw > W + 1 ? 0.5 : pos);
      ctx.drawImage(v, dx, dy, dw, dh);
    } else {
      // Blurred cover background + the whole frame on top.
      const sb = Math.max(W / vw, H / vh);
      const bw = vw * sb, bh = vh * sb;
      ctx.save();
      ctx.filter = `blur(${Math.round(W / 22)}px) brightness(0.7)`;
      ctx.drawImage(v, (W - bw) / 2, (H - bh) / 2, bw, bh);
      ctx.restore();
      const s = Math.min(W / vw, H / vh) * zoom;
      const dw = vw * s, dh = vh * s;
      ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
  }

  function preview() {
    const c = $("rf-canvas");
    drawFrame(c.getContext("2d"), c.width, c.height);
  }

  function loop() {
    preview();
    updatePlayer();
    const v = $("rf-video");
    if (!v.paused && !v.ended) raf = requestAnimationFrame(loop);
  }

  // ---------- Reels guide overlay (reuses measured SAFE_ZONES) ----------
  function renderGuide() {
    const layer = $("rf-overlays");
    layer.innerHTML = "";
    if (!$("rf-guide").checked || exporting) return;
    SAFE_ZONES.reels.forEach(zd => {
      const z = document.createElement("div");
      z.className = "zone reels";
      Object.assign(z.style, { left: zd.x + "%", top: zd.y + "%", width: zd.w + "%", height: zd.h + "%",
        background: "color-mix(in srgb, currentColor 35%, transparent)" });
      z.dataset.label = "Reels · " + t(zd.key);
      layer.appendChild(z);
    });
  }

  // ---------- simple player ----------
  function updatePlayer() {
    const v = $("rf-video");
    if (!v.duration) return;
    $("rf-seek").value = Math.round((v.currentTime / v.duration) * 1000);
    $("rf-time").textContent = fmtTime(v.currentTime).replace(/\.\d+$/, "");
    $("rf-play").textContent = v.paused ? "▶" : "❚❚";
  }

  function trimRange(v) {
    const start = Math.max(0, parseFloat($("rf-start").value) || 0);
    let end = parseFloat($("rf-end").value) || 0;
    if (!end || end > v.duration) end = v.duration;
    return { start: Math.min(start, Math.max(0, end - 0.1)), end };
  }

  // ---------- export ----------
  function pickMime() {
    // H.264 first: it's what Instagram, TikTok, YouTube and editing apps accept everywhere.
    // AAC audio where the browser has it (Windows/Mac Chrome, Edge, Safari), else Opus.
    const types = [
      "video/mp4;codecs=avc1.640028,mp4a.40.2",
      "video/mp4;codecs=avc1.4D401F,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
      "video/mp4;codecs=avc1,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01F,opus",
      "video/mp4;codecs=avc1,opus",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm"
    ];
    if (typeof MediaRecorder === "undefined") return null;
    return types.find(tp => MediaRecorder.isTypeSupported(tp)) || null;
  }

  function audioTrack(v) {
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        audioSource = audioCtx.createMediaElementSource(v);
        audioDest = audioCtx.createMediaStreamDestination();
        audioSource.connect(audioDest);
        audioSource.connect(audioCtx.destination); // keep sound audible in normal preview
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioDest.stream.getAudioTracks()[0] || null;
    } catch (e) {
      return null; // video without audio, or browser without Web Audio
    }
  }

  async function exportVideo() {
    if (exporting) return;
    const v = $("rf-video");
    const mime = pickMime();
    const status = $("rf-status");
    if (!mime || !HTMLCanvasElement.prototype.captureStream) { status.textContent = t("rf.unsupported"); return; }

    const W = parseInt($("rf-size").value, 10), H = Math.round(W * 16 / 9);
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const ctx = out.getContext("2d");
    const { start, end } = trimRange(v);

    exporting = true;
    renderGuide();
    $("rf-export").disabled = true;
    $("rf-progress").hidden = false;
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
    if (audioCtx) audioSource.disconnect(audioCtx.destination); // silent while saving
    v.muted = false;
    rec.start(500);
    await v.play();

    await new Promise(resolve => {
      const tick = () => {
        drawFrame(ctx, W, H);
        preview();
        const p = Math.min(100, Math.round(((v.currentTime - start) / (end - start)) * 100));
        status.textContent = tf("rf.saving", { p });
        $("rf-progress").firstElementChild.style.width = p + "%";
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
    $("rf-progress").hidden = true;
    $("rf-export").disabled = false;
    exporting = false;
    renderGuide();
    updatePlayer();
  }

  // ---------- setup ----------
  function setMode(m) {
    mode = m;
    document.querySelectorAll("#rf-mode .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
    const hint = $("rf-mode-hint");
    hint.dataset.i18n = m === "crop" ? "rf.cropHint" : "rf.blurHint";
    hint.textContent = t(hint.dataset.i18n);
    $("rf-pos-row").hidden = m !== "crop";
    preview();
  }

  function loadFile(file) {
    if (!file || exporting) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    fileName = baseName(file.name);
    const v = $("rf-video");
    v.src = objectUrl;
    $("rf-name").textContent = file.name;
    $("rf-status").textContent = "";
    document.querySelector("#rf-file").closest(".file-drop").classList.add("has-file");
    v.onloadedmetadata = () => {
      $("rf-start").value = 0;
      $("rf-end").value = v.duration.toFixed(1);
    };
    v.onloadeddata = () => {
      $("rf-empty").hidden = true;
      $("rf-player").hidden = false;
      $("rf-export").disabled = false;
      preview();
      updatePlayer();
    };
    v.onerror = () => { $("rf-status").textContent = t("ex.error"); };
  }

  function init() {
    const v = $("rf-video");
    $("rf-file").addEventListener("change", e => loadFile(e.target.files[0]));
    document.querySelectorAll("#rf-mode .seg-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    ["rf-pos", "rf-zoom"].forEach(id => $(id).addEventListener("input", preview));
    $("rf-guide").addEventListener("change", renderGuide);
    $("rf-play").addEventListener("click", () => {
      if (exporting || !v.src) return;
      if (v.paused) { audioCtx && audioCtx.resume(); v.play(); } else v.pause();
    });
    v.addEventListener("play", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); });
    v.addEventListener("pause", updatePlayer);
    v.addEventListener("seeked", () => { if (!exporting) { preview(); updatePlayer(); } });
    $("rf-seek").addEventListener("input", e => {
      if (exporting || !v.duration) return;
      v.currentTime = (e.target.value / 1000) * v.duration;
    });
    $("rf-set-start").addEventListener("click", () => { $("rf-start").value = v.currentTime.toFixed(1); });
    $("rf-set-end").addEventListener("click", () => { $("rf-end").value = v.currentTime.toFixed(1); });
    $("rf-export").addEventListener("click", exportVideo);
    document.addEventListener("langchange", () => { renderGuide(); setMode(mode); });
    setMode("crop");
    renderGuide();
  }

  return { init, loadFile };
})();
