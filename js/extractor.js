// 2. Last Frame & Sheet Extractor
const MAX_FRAMES = 120; // safety cap so long videos don't freeze the browser

const Extractor = (() => {
  let objectUrl = null;
  let fileName = "video";
  let busy = false;
  let mode = "count";
  const $ = id => document.getElementById(id);

  function seek(video, time) {
    return new Promise((resolve, reject) => {
      const done = () => { video.removeEventListener("seeked", done); video.removeEventListener("error", fail); resolve(); };
      const fail = () => { video.removeEventListener("seeked", done); reject(new Error("seek failed")); };
      video.addEventListener("seeked", done);
      video.addEventListener("error", fail);
      video.currentTime = Math.max(0, Math.min(time, video.duration));
    });
  }

  function frameCanvas(video) {
    const c = document.createElement("canvas");
    c.width = video.videoWidth;
    c.height = video.videoHeight;
    c.getContext("2d").drawImage(video, 0, 0, c.width, c.height);
    return c;
  }

  // Seeking exactly to `duration` often yields a black frame; step back slightly.
  const lastTime = v => Math.max(0, v.duration - 0.05);

  // Which moments to capture, based on the selected mode.
  function frameTimes(v) {
    const d = v.duration;
    if (!Number.isFinite(d) || d <= 0) return { times: [], capped: false };
    const times = [];
    if (mode === "count") {
      const n = parseInt($("ex-count").value, 10);
      for (let i = 0; i < n; i++) times.push(i === n - 1 ? lastTime(v) : (d * i) / (n - 1));
      return { times, capped: false };
    }
    const step = Math.max(0.1, parseFloat($("ex-interval").value) || 1);
    for (let k = 0; k * step < d - 0.05; k++) {
      if (times.length >= MAX_FRAMES) return { times, capped: true };
      times.push(+(k * step).toFixed(3));
    }
    if (times.length < MAX_FRAMES && lastTime(v) - times[times.length - 1] > 0.05) times.push(lastTime(v));
    return { times, capped: false };
  }

  function updateCount() {
    const v = $("ex-video");
    const el = $("ex-preview-count");
    if (!v.src || !Number.isFinite(v.duration)) { el.textContent = ""; return; }
    const { times, capped } = frameTimes(v);
    el.textContent = capped ? tf("ex.capped", { n: times.length, max: MAX_FRAMES }) : tf("ex.willExtract", { n: times.length });
  }

  function status(text) { $("ex-status").textContent = text || ""; }

  async function run(task) {
    if (busy) return;
    busy = true;
    const v = $("ex-video");
    v.pause();
    status(t("ex.working"));
    try { await task(v); status(t("ex.done")); }
    catch (e) { console.error(e); status(t("ex.error")); }
    finally { busy = false; }
  }

  async function saveFrame(v, time, suffix) {
    await seek(v, time);
    const blob = await canvasToPng(frameCanvas(v));
    downloadBlob(blob, `${fileName}_${suffix}.png`);
  }

  const stamp = sec => sec.toFixed(2).replace(".", "s") ; // 12.5 → "12s50"

  async function makeSheet(v) {
    const { times } = frameTimes(v);
    const n = times.length;
    const cols = n <= 4 ? n : n === 6 ? 3 : n <= 8 ? 4 : n <= 24 ? 6 : 8;
    const rows = Math.ceil(n / cols);
    const cellW = n <= 8 ? 360 : n <= 24 ? 260 : 200;
    const cellH = Math.round(cellW * v.videoHeight / v.videoWidth);
    const pad = 16, head = 56, label = 30;

    const sheet = $("ex-sheet-preview");
    sheet.width = pad + cols * (cellW + pad);
    sheet.height = head + rows * (cellH + label + pad) + pad;
    const ctx = sheet.getContext("2d");
    ctx.fillStyle = "#0b0d12";
    ctx.fillRect(0, 0, sheet.width, sheet.height);
    ctx.fillStyle = "#e8eaf0";
    ctx.font = "bold 22px system-ui, sans-serif";
    ctx.fillText(`${fileName}  ·  ${v.videoWidth}×${v.videoHeight}  ·  ${fmtTime(v.duration)}  ·  ${n}`, pad, 36);

    for (let i = 0; i < n; i++) {
      status(tf("ex.progress", { i: i + 1, n }));
      await seek(v, times[i]);
      const col = i % cols, row = Math.floor(i / cols);
      const x = pad + col * (cellW + pad);
      const y = head + row * (cellH + label + pad);
      ctx.drawImage(v, x, y, cellW, cellH);
      ctx.fillStyle = "#8b92a5";
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(`#${i + 1}  ${fmtTime(times[i])}`, x, y + cellH + 21);
    }
    sheet.hidden = false;
    downloadBlob(await canvasToPng(sheet), `${fileName}_sheet_${n}.png`);
  }

  async function makeZip_(v) {
    const { times } = frameTimes(v);
    const files = [];
    const digits = String(times.length).length;
    for (let i = 0; i < times.length; i++) {
      status(tf("ex.progress", { i: i + 1, n: times.length }));
      await seek(v, times[i]);
      const blob = await canvasToPng(frameCanvas(v));
      files.push({
        name: `${fileName}_${String(i + 1).padStart(digits, "0")}_${stamp(times[i])}.png`,
        data: new Uint8Array(await blob.arrayBuffer())
      });
    }
    downloadBlob(makeZip(files), `${fileName}_frames_${files.length}.zip`);
  }

  function setEnabled(on) {
    ["ex-last", "ex-current", "ex-sheet", "ex-zip"].forEach(id => { $(id).disabled = !on; });
  }

  function setMode(m) {
    mode = m;
    document.querySelectorAll("#ex-mode .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === m));
    document.querySelectorAll("[data-ex-for]").forEach(el => { el.hidden = el.dataset.exFor !== m; });
    updateCount();
  }

  function loadFile(file) {
    if (!file) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    fileName = baseName(file.name);
    const v = $("ex-video");
    setEnabled(false);
    $("ex-sheet-preview").hidden = true;
    status("");
    v.src = objectUrl;
    v.hidden = false;
    $("ex-empty").hidden = true;
    $("ex-name").textContent = file.name;
    v.onloadeddata = () => { setEnabled(true); updateCount(); };
    v.onerror = () => status(t("ex.error"));
    document.querySelector("#ex-file").closest(".file-drop").classList.add("has-file");
  }

  function init() {
    $("ex-file").addEventListener("change", e => loadFile(e.target.files[0]));
    $("ex-last").addEventListener("click", () => run(v => saveFrame(v, lastTime(v), "last")));
    $("ex-current").addEventListener("click", () => run(v => saveFrame(v, v.currentTime, stamp(v.currentTime))));
    $("ex-sheet").addEventListener("click", () => run(makeSheet));
    $("ex-zip").addEventListener("click", () => run(makeZip_));
    document.querySelectorAll("#ex-mode .seg-btn").forEach(b => b.addEventListener("click", () => setMode(b.dataset.mode)));
    $("ex-count").addEventListener("change", updateCount);
    $("ex-interval").addEventListener("input", updateCount);
    document.addEventListener("langchange", updateCount);
  }
  return { init, loadFile };
})();
