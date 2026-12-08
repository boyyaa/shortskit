// Shared helpers
// On phones, a plain download lands in Files/Downloads, not the photo gallery.
// For videos and images we collect the files and offer the share sheet ("Save Video" / "Save Image").
// The sheet needs a fresh tap, because long exports lose the original tap's permission.
const ShareSave = (() => {
  let queue = [];
  const can = f => {
    try { return !!(navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; }
  };
  function el(id) { return document.getElementById(id); }
  function show() {
    const n = queue.length;
    el("share-title").textContent = n > 1 ? tf("share.titleN", { n }) : t("share.title");
    el("share-sheet").hidden = false;
  }
  function close() { el("share-sheet").hidden = true; queue = []; }
  function init() {
    if (!el("share-sheet")) return;
    el("share-close").addEventListener("click", close);
    el("share-sheet").addEventListener("click", e => { if (e.target.id === "share-sheet") close(); });
    el("share-photos").addEventListener("click", async () => {
      const files = queue.map(q => q.file);
      try { await navigator.share({ files }); close(); }
      catch (e) { if (e && e.name === "AbortError") return; queue.forEach(q => plainDownload(q.blob, q.name)); close(); }
    });
    el("share-dl").addEventListener("click", () => { queue.forEach(q => plainDownload(q.blob, q.name)); close(); });
  }
  function offer(blob, name) {
    if (!(typeof IS_TOUCH !== "undefined" && IS_TOUCH) || !el("share-sheet")) return false;
    if (!/^(video|image)\//.test(blob.type)) return false;
    let file;
    try { file = new File([blob], name, { type: blob.type.split(";")[0] }); } catch (e) { return false; }
    if (!can(file)) return false;
    queue.push({ blob, name, file });
    show();
    return true;
  }
  // Several pictures at once (phones): one share sheet → "Save N images" puts them all in Photos.
  function offerMany(items) {
    if (!(typeof IS_TOUCH !== "undefined" && IS_TOUCH) || !el("share-sheet") || !navigator.canShare) return false;
    let files;
    try { files = items.map(it => new File([it.blob], it.name, { type: it.blob.type.split(";")[0] })); } catch (e) { return false; }
    try { if (!navigator.canShare({ files })) return false; } catch (e) { return false; }
    queue = items.map((it, i) => ({ blob: it.blob, name: it.name, file: files[i] }));
    show();
    return true;
  }
  document.addEventListener("DOMContentLoaded", init);
  return { offer, offerMany };
})();

function downloadBlob(blob, filename) {
  if (ShareSave.offer(blob, filename)) return;
  plainDownload(blob, filename);
}

function plainDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function canvasToPng(canvas) {
  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function baseName(name) {
  // iPhone file names come decomposed (í = i + ´): fold accents first, then tidy up.
  return (name || "video").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").normalize("NFC")
    .replace(/\.[^.]+$/, "").replace(/[^\w\-가-힣 ]+/g, "_").replace(/[_\s]*_[_\s]*/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "video";
}

// Minimal ZIP writer (no compression — PNGs are already compressed). No library needed.
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tbl[n] = c >>> 0;
  }
  return tbl;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// files: [{ name: "a.png", data: Uint8Array }]
function makeZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data), size = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh, name, f.data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true);
    ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true); ch.setUint32(20, size, true);
    ch.setUint32(24, size, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(ch, name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end], { type: "application/zip" });
}

// Reads numbers the way people type them:
// "1,250,000", "1.2M", "50K", "3B", "125만", "3억 5천만", "1조", "12.5%", "₩3,500"
function parseSmartNumber(input) {
  let s = String(input || "").trim().replace(/[,\s]/g, "").replace(/[₩$€£¥%+]/g, "");
  if (!s) return NaN;
  const neg = s.startsWith("-");
  if (neg) s = s.slice(1);
  const latin = s.match(/^(\d*\.?\d+)([kmb])?$/i);
  if (latin) {
    const mult = { k: 1e3, m: 1e6, b: 1e9 }[(latin[2] || "").toLowerCase()] || 1;
    return (neg ? -1 : 1) * parseFloat(latin[1]) * mult;
  }
  // Korean units: 조 > 억 > 만 are big groups; 천/백/십 are small multipliers inside a group.
  const big = { "조": 1e12, "억": 1e8, "만": 1e4 };
  const small = { "천": 1e3, "백": 1e2, "십": 10 };
  if (!/^[\d.조억만천백십]+$/.test(s) || !/[조억만천백십]/.test(s)) return NaN;
  let total = 0, group = 0, buf = "";
  for (const ch of s) {
    if (/[\d.]/.test(ch)) { buf += ch; continue; }
    if (small[ch]) {                       // e.g. "5천" → 5000 inside the current group
      group += (buf === "" ? 1 : parseFloat(buf)) * small[ch];
    } else {                               // 만/억/조 closes the group: "3억" → 3 × 1e8
      if (buf !== "") group += parseFloat(buf);
      total += (group || 1) * big[ch];
      group = 0;
    }
    buf = "";
  }
  if (buf !== "") group += parseFloat(buf);
  total += group;
  return (neg ? -1 : 1) * total;
}

function fmtTime(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, "0");
  return `${m}:${s}`;
}

// The video added in one tab is offered to the other tab too (both tabs work on the same file).
const SharedFile = { file: null };
