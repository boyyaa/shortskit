// 1. Safe Zone Checker
// Zone values are % of a 1080x1920 frame (approximate; apps change UI often — tweak here).
const SAFE_ZONES = {
  // Measured Dec 2026 on iPhone (Instagram app, Reels viewer) with a calibration grid video.
  // Caption starts ~88% with a short caption; 82% leaves room for longer captions / music line.
  reels: [
    { key: "zone.top",     x: 0,  y: 0,  w: 100, h: 12 },
    { key: "zone.buttons", x: 85, y: 62, w: 15,  h: 38 },
    { key: "zone.caption", x: 0,  y: 82, w: 85,  h: 18 }
  ],
  // Measured Dec 2026 on iPhone (YouTube app) with a calibration grid video.
  // Note: on tall phones Shorts fills the height and crops ~4% off each side.
  // Measured Dec 2026 on iPhone (Instagram Story viewer). No side crop; no right-side buttons.
  story: [
    { key: "zone.top",     x: 0,  y: 0,  w: 100, h: 9 },
    { key: "zone.reply",   x: 0,  y: 93, w: 100, h: 7 }
  ],
  shorts: [
    { key: "zone.top",     x: 0,  y: 0,  w: 100, h: 12 },
    { key: "zone.buttons", x: 84, y: 52, w: 16,  h: 48 },
    { key: "zone.caption", x: 0,  y: 78, w: 84,  h: 22 }
  ],
  // Measured Dec 2026 on iPhone (TikTok app). Wider button column than other apps.
  tiktok: [
    { key: "zone.top",     x: 0,  y: 0,  w: 100, h: 13 },
    { key: "zone.buttons", x: 83, y: 45, w: 17,  h: 55 },
    { key: "zone.caption", x: 0,  y: 80, w: 83,  h: 20 }
  ]
};
// Instagram's profile grid shows Reels as a 3:4 crop (1080x1440) of the 9:16 frame
// → 240px hidden top & bottom (12.5%). Changed from 4:5 in 2025.
// TikTok's profile grid uses the same 3:4 crop (checked Dec 2026).
const GRID_CUT = 12.5;

const SafeZone = (() => {
  let objectUrl = null;
  const stage = () => document.getElementById("sz-stage");
  const ov = () => document.getElementById("sz-overlays");

  function render() {
    const layer = ov();
    layer.innerHTML = "";
    const opacity = parseFloat(document.getElementById("sz-opacity").value);
    const active = [...document.querySelectorAll(".sz-layer:checked")].map(i => i.value);

    active.forEach(name => {
      if (name === "grid") {
        [[0, GRID_CUT], [100 - GRID_CUT, GRID_CUT]].forEach(([y, h], i) => {
          const z = document.createElement("div");
          z.className = "zone grid";
          Object.assign(z.style, { left: "0", top: y + "%", width: "100%", height: h + "%",
            background: `rgba(250,204,21,${opacity * 0.6})`, borderStyle: "none" });
          z.dataset.label = t("zone.gridcut");
          layer.appendChild(z);
        });
        [GRID_CUT, 100 - GRID_CUT].forEach(y => {
          const l = document.createElement("div");
          l.className = "grid-line";
          l.style.top = y + "%";
          layer.appendChild(l);
        });
        return;
      }
      (SAFE_ZONES[name] || []).forEach(zd => {
        const z = document.createElement("div");
        z.className = "zone " + name;
        Object.assign(z.style, { left: zd.x + "%", top: zd.y + "%", width: zd.w + "%", height: zd.h + "%" });
        z.style.background = `color-mix(in srgb, currentColor ${Math.round(opacity * 100)}%, transparent)`;
        z.dataset.label = ({ reels: "Reels", story: "Story", shorts: "Shorts", tiktok: "TikTok" })[name] + " · " + t(zd.key);
        layer.appendChild(z);
      });
    });
  }

  function loadFile(file) {
    const s = stage();
    s.querySelectorAll("video, img").forEach(el => el.remove());
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (!file) return;
    objectUrl = URL.createObjectURL(file);
    let media;
    if (file.type.startsWith("video/")) {
      media = document.createElement("video");
      Object.assign(media, { src: objectUrl, controls: true, loop: true, playsInline: true, muted: true, autoplay: true });
    } else {
      media = document.createElement("img");
      media.src = objectUrl;
      media.alt = file.name;
    }
    s.insertBefore(media, ov());
    s.querySelector(".empty").hidden = true;
    document.getElementById("sz-name").textContent = file.name;
    document.querySelector("#sz-file").closest(".file-drop").classList.add("has-file");
  }

  function init() {
    document.getElementById("sz-file").addEventListener("change", e => loadFile(e.target.files[0]));
    document.querySelectorAll(".sz-layer").forEach(i => i.addEventListener("change", render));
    document.getElementById("sz-opacity").addEventListener("input", render);
    document.addEventListener("langchange", render);
    render();
  }
  return { init, loadFile };
})();
