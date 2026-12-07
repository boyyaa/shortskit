/* ShortsKit — follow the person when cropping a horizontal video to vertical.
   Finds people with Google's free MediaPipe object detector, running in the browser
   (the model downloads once; the video never leaves the device). Then plans a calm
   "camera" path: it holds still while the person stays near the middle, glides when
   they move away, and jumps at scene cuts. */
const Reframe = (() => {
  const MP_VER = "0.10.14";
  const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VER}`;
  const MODEL = "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite";
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  let detectorPromise = null;

  // Returns detect(canvas) → [{x, y, w, h, score}] in 0..1 of the canvas.
  function loadDetector() {
    if (typeof window !== "undefined" && typeof window.__SK_DETECT === "function") return Promise.resolve(window.__SK_DETECT); // tests
    if (detectorPromise) return detectorPromise;
    detectorPromise = (async () => {
      const vision = await import(/* webpackIgnore: true */ `${MP_URL}/vision_bundle.mjs`);
      const files = await vision.FilesetResolver.forVisionTasks(`${MP_URL}/wasm`);
      const make = delegate => vision.ObjectDetector.createFromOptions(files, {
        baseOptions: { modelAssetPath: MODEL, delegate },
        runningMode: "IMAGE", scoreThreshold: 0.3, maxResults: 5, categoryAllowlist: ["person"]
      });
      let det;
      try { det = await make("GPU"); } catch (e) { det = await make("CPU"); }
      return canvas => {
        const r = det.detect(canvas);
        return (r.detections || []).map(d => {
          const b = d.boundingBox;
          return { x: b.originX / canvas.width, y: b.originY / canvas.height, w: b.width / canvas.width, h: b.height / canvas.height,
            score: d.categories && d.categories[0] ? d.categories[0].score : 0.5 };
        });
      };
    })();
    detectorPromise.catch(() => { detectorPromise = null; });
    return detectorPromise;
  }

  /* Analyse the video. Returns a track: { scenes: [{start, end, pts: [{t, f}]}] }
     where f = horizontal centre of the subject as a fraction of the video width (null = nobody). */
  async function analyze(url, dur, onProgress, isCancelled) {
    const detect = await loadDetector();
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    Object.assign(v.style, { position: "fixed", left: "-9999px", width: "2px", height: "2px", opacity: "0" });
    document.body.appendChild(v);
    try {
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; v.load(); });
      const vw = v.videoWidth, vh = v.videoHeight;
      const DW = 320, DH = Math.round(320 * vh / vw);
      const c = document.createElement("canvas"); c.width = DW; c.height = DH;
      const g = c.getContext("2d", { willReadFrequently: true });
      const tiny = document.createElement("canvas"); tiny.width = 16; tiny.height = 9; // colour thumbnail for scene cuts
      const tg = tiny.getContext("2d", { willReadFrequently: true });
      const fps = clamp(240 / dur, 1, 4);
      const n = Math.max(2, Math.ceil(dur * fps));
      const raw = []; let prevThumb = null;
      for (let i = 0; i < n; i++) {
        if (isCancelled && isCancelled()) throw new Error("cancelled");
        const t = Math.min(dur - 0.04, i / fps);
        v.currentTime = t;
        await new Promise(r => v.addEventListener("seeked", r, { once: true }));
        g.drawImage(v, 0, 0, DW, DH);
        tg.drawImage(c, 0, 0, 16, 9);
        const td = tg.getImageData(0, 0, 16, 9).data, thumb = new Float32Array(432);
        for (let p = 0; p < 144; p++) { thumb[p * 3] = td[p * 4]; thumb[p * 3 + 1] = td[p * 4 + 1]; thumb[p * 3 + 2] = td[p * 4 + 2]; }
        let diff = 0;
        if (prevThumb) { for (let p = 0; p < 432; p++) diff += Math.abs(thumb[p] - prevThumb[p]); diff /= 432; }
        prevThumb = thumb;
        let boxes = [];
        try { boxes = detect(c) || []; } catch (e) { boxes = []; }
        raw.push({ t, cut: i > 0 && diff > 32, boxes });
        onProgress && onProgress((i + 1) / n);
        if (i % 4 === 3) await new Promise(r => setTimeout(r, 0)); // keep the page responsive
      }
      return plan(raw, dur, (vh * 9 / 16) / vw);
    } finally { v.removeAttribute("src"); v.load(); v.remove(); }
  }

  // Pick one subject per moment and turn it into a calm camera path.
  // win = crop width as a fraction of the video width (≈0.32 for 16:9 → 9:16)
  function plan(raw, dur, win = 0.32) {
    const scenes = [];
    let cur = null;
    raw.forEach((s, i) => {
      if (!cur || s.cut) { cur = { start: s.t, samples: [] }; scenes.push(cur); }
      cur.samples.push(s);
    });
    scenes.forEach((sc, k) => { sc.end = k + 1 < scenes.length ? scenes[k + 1].start : dur; });
    for (const sc of scenes) {
      // 1) subject per sample. If everyone (who isn't tiny) fits in the vertical frame, frame the whole group;
      //    otherwise follow one person: whoever we followed last, or else the biggest, most central one.
      let last = null;
      const xs = sc.samples.map(s => {
        if (!s.boxes.length) return null;
        const maxA = Math.max(...s.boxes.map(b => b.w * b.h));
        const main = s.boxes.filter(b => b.w * b.h >= maxA * 0.25); // ignore small people far in the background
        const left = Math.min(...main.map(b => b.x)), right = Math.max(...main.map(b => b.x + b.w));
        if (main.length > 1 && right - left <= win * 0.92) { last = (left + right) / 2; return last; }
        let best = null, bs = -Infinity;
        for (const b of main) {
          const cx = b.x + b.w / 2, area = b.w * b.h;
          const score = last == null ? area * (1.2 - Math.abs(cx - 0.5)) * b.score : area * b.score - Math.abs(cx - last) * 0.8;
          if (score > bs) { bs = score; best = cx; }
        }
        last = best;
        return best;
      });
      // 2) fill gaps with the nearest known position (nobody at all → null)
      const known = xs.map((x, i) => (x == null ? null : i)).filter(i => i != null);
      if (!known.length) { sc.pts = [{ t: sc.start, f: null }]; continue; }
      const filled = xs.map((x, i) => {
        if (x != null) return x;
        let nb = known[0]; for (const j of known) if (Math.abs(j - i) < Math.abs(nb - i)) nb = j;
        return xs[nb];
      });
      // 3) smooth the path without lag (we know the whole video, so look both ways)
      const ts = sc.samples.map(x => x.t), SIG = 0.45;
      const sm = filled.map((_, i) => {
        let acc = 0, w = 0;
        for (let j = 0; j < filled.length; j++) {
          const dt = ts[j] - ts[i]; if (Math.abs(dt) > SIG * 3) continue;
          const wt = Math.exp(-(dt * dt) / (2 * SIG * SIG)); acc += filled[j] * wt; w += wt;
        }
        return acc / w;
      });
      // 4) hold still for small wobbles (a fraction of the crop width), glide with a speed limit
      const DEAD = 0.12 * win, SPEED = 0.8;
      let cam = sm[0];
      const path = sm.map((x, i) => {
        const dt = i ? ts[i] - ts[i - 1] : 0, d = x - cam;
        if (Math.abs(d) > DEAD) cam += clamp(d - Math.sign(d) * DEAD * 0.5, -SPEED * dt, SPEED * dt);
        else cam += d * Math.min(1, dt * 0.8); // settle back to the centre slowly when they stand still
        return cam;
      });
      sc.pts = sc.samples.map((s, i) => ({ t: s.t, f: +path[i].toFixed(4) }));
    }
    return { scenes: scenes.map(s => ({ start: s.start, end: s.end, pts: s.pts })) };
  }
  function median(a) { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }

  // Subject centre (fraction of video width) at time t, or null.
  function at(track, t) {
    if (!track) return null;
    const sc = track.scenes.find(s => t >= s.start && t < s.end) || track.scenes[track.scenes.length - 1];
    const p = sc.pts;
    if (!p.length || p[0].f == null) return null;
    if (t <= p[0].t) return p[0].f;
    for (let i = 1; i < p.length; i++) if (t <= p[i].t) { const a = p[i - 1], b = p[i], k = (t - a.t) / (b.t - a.t || 1); return a.f + (b.f - a.f) * k; }
    return p[p.length - 1].f;
  }

  return { analyze, at, loadDetector, plan };
})();
