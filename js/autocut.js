/* ShortsKit — "make it N seconds" on the device.
   Scores every moment of the video by movement, loudness and sharpness, then picks the
   best parts so they add up to exactly the target length. Cuts land on quiet moments
   so speech is not chopped mid-word where possible. Nothing is uploaded. */
const AutoCut = (() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Loudness per 0.1 s (null if the browser can't decode this file's audio).
  async function audioEnvelope(file, dur) {
    try {
      const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OAC || !file) return null;
      const buf = await file.arrayBuffer();
      const ctx = new OAC(1, 8000, 8000);
      const audio = await new Promise((res, rej) => {
        const p = ctx.decodeAudioData(buf, res, rej);
        if (p && p.then) p.then(res, rej);
      });
      const sr = audio.sampleRate, step = Math.round(sr * 0.1);
      const chans = Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c));
      const n = Math.ceil(audio.length / step), env = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let s = 0, k = 0;
        for (let j = i * step; j < Math.min(audio.length, (i + 1) * step); j += 4) {
          let v = 0; for (const ch of chans) v += ch[j]; v /= chans.length;
          s += v * v; k++;
        }
        env[i] = Math.sqrt(s / Math.max(1, k));
      }
      return env;
    } catch (e) { return null; }
  }

  // Movement, sharpness and brightness at evenly spaced moments.
  async function videoSamples(url, dur, onProgress) {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    Object.assign(v.style, { position: "fixed", left: "-9999px", width: "2px", height: "2px", opacity: "0" });
    document.body.appendChild(v);
    try {
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = rej; v.load(); });
      const W = 32, H = 56, c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true });
      const fps = clamp(160 / dur, 0.5, 3);
      const n = Math.max(2, Math.floor(dur * fps));
      const out = []; let prev = null;
      for (let i = 0; i < n; i++) {
        const t = Math.min(dur - 0.05, (i + 0.5) / fps);
        v.currentTime = t;
        await new Promise(r => v.addEventListener("seeked", r, { once: true }));
        g.drawImage(v, 0, 0, W, H);
        const d = g.getImageData(0, 0, W, H).data, gray = new Float32Array(W * H);
        let bright = 0;
        for (let p = 0; p < W * H; p++) { gray[p] = d[p * 4] * 0.3 + d[p * 4 + 1] * 0.59 + d[p * 4 + 2] * 0.11; bright += gray[p]; }
        bright /= W * H;
        let motion = 0;
        if (prev) { for (let p = 0; p < W * H; p++) motion += Math.abs(gray[p] - prev[p]); motion /= W * H; }
        let lap = 0, lm = 0, cnt = 0;
        for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
          const p = y * W + x, l = 4 * gray[p] - gray[p - 1] - gray[p + 1] - gray[p - W] - gray[p + W];
          lap += l * l; lm += l; cnt++;
        }
        out.push({ t, motion, sharp: lap / cnt - (lm / cnt) ** 2, bright });
        prev = gray;
        onProgress && onProgress((i + 1) / n);
      }
      if (out.length > 1) out[0].motion = out[1].motion;
      return out;
    } finally { v.removeAttribute("src"); v.load(); v.remove(); }
  }

  // Robust 0..1 scaling (90th percentile = 1).
  function norm(arr) {
    const s = [...arr].sort((a, b) => a - b), hi = s[Math.floor(s.length * 0.9)] || 1, lo = s[Math.floor(s.length * 0.1)] || 0;
    return arr.map(x => clamp((x - lo) / Math.max(1e-6, hi - lo), 0, 1.2));
  }

  /* file, url: the video; dur: its length; total: seconds of source footage to keep.
     Returns [{start, end}] in time order, adding up to `total`. */
  async function plan(file, url, dur, total, onProgress) {
    if (dur <= total + 0.3) return [{ start: 0, end: dur }];
    const [env, samples] = await Promise.all([
      audioEnvelope(file, dur),
      videoSamples(url, dur, p => onProgress && onProgress(p))
    ]);
    const mot = norm(samples.map(s => s.motion)), shp = norm(samples.map(s => Math.sqrt(Math.max(0, s.sharp))));
    const loudAt = t => { if (!env) return 0; const i = Math.round(t * 10); let m = 0; for (let k = i - 3; k <= i + 3; k++) m = Math.max(m, env[clamp(k, 0, env.length - 1)] || 0); return m; };
    const aud = env ? norm(samples.map(s => loudAt(s.t))) : samples.map(() => 0);
    const wA = env ? 0.4 : 0, wM = env ? 0.45 : 0.75, wS = 0.15 + (env ? 0 : 0.1);
    // score on a 0.25 s grid
    const G = 0.25, gn = Math.ceil(dur / G), grid = new Float32Array(gn);
    for (let k = 0; k < gn; k++) {
      const t = k * G;
      let j = samples.findIndex(s => s.t >= t); if (j < 0) j = samples.length - 1;
      const i0 = Math.max(0, j - 1), a = samples[i0], b = samples[j];
      const f = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
      const at = (arr) => arr[i0] * (1 - f) + arr[j] * f;
      let sc = wM * at(mot) + wA * at(aud) + wS * at(shp);
      const br = a.bright * (1 - f) + b.bright * f;
      if (br < 22) sc *= 0.25; // black or near-black frames
      grid[k] = sc;
    }
    // how many parts: ~5–10 s each
    const n = clamp(Math.round(total / 6), 1, 6), len = total / n, wl = Math.max(1, Math.round(len / G));
    const pref = new Float32Array(gn + 1); for (let k = 0; k < gn; k++) pref[k + 1] = pref[k] + grid[k];
    const winScore = k => (pref[Math.min(gn, k + wl)] - pref[k]) / wl;
    const picked = [];
    const cands = []; for (let k = 0; k + wl <= gn; k++) cands.push(k);
    cands.sort((a, b) => winScore(b) - winScore(a));
    const gapK = Math.round(0.5 / G);
    for (const k of cands) {
      if (picked.length >= n) break;
      if (picked.every(p => k + wl + gapK <= p || p + wl + gapK <= k)) picked.push(k);
    }
    // if the video is too short for spaced parts, fall back to evenly spread parts
    if (picked.length < n) { picked.length = 0; for (let i = 0; i < n; i++) picked.push(Math.round(((dur - len) * (i + 0.5) / n) / G)); }
    picked.sort((a, b) => a - b);
    // nudge each start to the quietest moment within ±0.4 s, keeping the length
    const quiet = t => (env ? env[clamp(Math.round(t * 10), 0, env.length - 1)] : 0);
    const segs = picked.map(k => {
      let s = k * G, best = s, bq = Infinity;
      if (env) for (let d = -0.4; d <= 0.4001; d += 0.1) { const c = clamp(s + d, 0, dur - len); const q = quiet(c) + quiet(c + len); if (q < bq) { bq = q; best = c; } }
      s = clamp(best, 0, dur - len);
      return { start: +s.toFixed(2), end: +(s + len).toFixed(2) };
    });
    for (let i = 1; i < segs.length; i++) if (segs[i].start < segs[i - 1].end) { const sh = segs[i - 1].end - segs[i].start; segs[i].start += sh; segs[i].end = Math.min(dur, segs[i].end + sh); }
    return segs;
  }
  return { plan };
})();
