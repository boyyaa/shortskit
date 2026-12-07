// 2. Last Frame & Sheet Extractor
const Extractor = (() => {
  let objectUrl = null;
  let fileName = "video";
  let busy = false;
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

  function status(key) { $("ex-status").textContent = key ? t(key) : ""; }

  async function run(task) {
    if (busy) return;
    busy = true;
    const v = $("ex-video");
    v.pause();
    status("ex.working");
    try { await task(v); status("ex.done"); }
    catch (e) { console.error(e); status("ex.error"); }
    finally { busy = false; }
  }

  async function saveFrame(v, time, suffix) {
    await seek(v, time);
    const blob = await canvasToPng(frameCanvas(v));
    downloadBlob(blob, `${fileName}_${suffix}.png`);
  }

  async function makeSheet(v) {
    const n = parseInt($("ex-count").value, 10);
    const cols = n === 6 ? 3 : 4;
    const rows = Math.ceil(n / cols);
    const cellW = 360;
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
    ctx.fillText(`${fileName}  ·  ${v.videoWidth}×${v.videoHeight}  ·  ${fmtTime(v.duration)}`, pad, 36);

    for (let i = 0; i < n; i++) {
      const time = i === n - 1 ? lastTime(v) : (v.duration * i) / (n - 1);
      await seek(v, time);
      const col = i % cols, row = Math.floor(i / cols);
      const x = pad + col * (cellW + pad);
      const y = head + row * (cellH + label + pad);
      ctx.drawImage(v, x, y, cellW, cellH);
      ctx.fillStyle = "#8b92a5";
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(`#${i + 1}  ${fmtTime(time)}`, x, y + cellH + 21);
    }
    sheet.hidden = false;
    downloadBlob(await canvasToPng(sheet), `${fileName}_sheet_${n}.png`);
  }

  function setEnabled(on) {
    ["ex-last", "ex-current", "ex-sheet"].forEach(id => { $(id).disabled = !on; });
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
    v.onloadeddata = () => setEnabled(true);
    v.onerror = () => status("ex.error");
    document.querySelector("#ex-file").closest(".file-drop").classList.add("has-file");
  }

  function init() {
    $("ex-file").addEventListener("change", e => loadFile(e.target.files[0]));
    $("ex-last").addEventListener("click", () => run(v => saveFrame(v, lastTime(v), "last")));
    $("ex-current").addEventListener("click", () => run(v => {
      const tm = v.currentTime;
      return saveFrame(v, tm, fmtTime(tm).replace(/[:.]/g, "-"));
    }));
    $("ex-sheet").addEventListener("click", () => run(makeSheet));
  }
  return { init };
})();
