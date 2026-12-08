/* ShortsKit — video saving with WebCodecs + a tiny MP4 writer.
   Why: MediaRecorder on iPhone (Safari, Chrome, in-app browsers) produces broken,
   green or blocky video from a canvas. Here every frame gets an exact timestamp and
   regular keyframes, so the file plays cleanly everywhere. Falls back to
   MediaRecorder when the browser has no VideoEncoder. Everything stays on the device. */

const Mp4 = (() => {
  const te = new TextEncoder();
  function cat(parts) {
    let n = 0; for (const p of parts) n += p.length;
    const out = new Uint8Array(n); let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }
  const u8 = v => Uint8Array.of(v & 255);
  const u16 = v => Uint8Array.of((v >>> 8) & 255, v & 255);
  const u32 = v => Uint8Array.of((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
  const i32 = v => u32(v >>> 0);
  const str = s => te.encode(s);
  const zeros = n => new Uint8Array(n);
  function box(type, ...parts) { const body = cat(parts.flat()); return cat([u32(body.length + 8), str(type), body]); }
  function full(type, version, flags, ...parts) { return box(type, u8(version), u8(flags >> 16), u16(flags & 0xffff), ...parts); }
  const MATRIX = cat([u32(0x00010000), u32(0), u32(0), u32(0), u32(0x00010000), u32(0), u32(0), u32(0), u32(0x40000000)]);

  // Descriptor with a 4-byte length (accepted by every player).
  function desc(tag, body) { const n = body.length; return cat([u8(tag), u8(0x80 | ((n >> 21) & 127)), u8(0x80 | ((n >> 14) & 127)), u8(0x80 | ((n >> 7) & 127)), u8(n & 127), body]); }
  function esds(asc, bitrate) {
    const dsi = desc(5, asc);
    const dcd = desc(4, cat([u8(0x40), u8(0x15), u8(0), u16(0), u32(bitrate), u32(bitrate), dsi]));
    const es = desc(3, cat([u16(0), u8(0), dcd, desc(6, u8(2))]));
    return full("esds", 0, 0, es);
  }
  function aacAsc(sampleRate, channels) {
    const rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    const fi = Math.max(0, rates.indexOf(sampleRate));
    return Uint8Array.of((2 << 3) | (fi >> 1), ((fi & 1) << 7) | (channels << 3));
  }

  function sampleEntry(tr) {
    if (tr.kind === "video") {
      return box("avc1", zeros(6), u16(1), zeros(16), u16(tr.width), u16(tr.height), u32(0x00480000), u32(0x00480000), u32(0), u16(1),
        zeros(32), u16(0x18), u16(0xffff), box("avcC", tr.description), box("pasp", u32(1), u32(1)));
    }
    const head = [zeros(6), u16(1), zeros(8), u16(tr.channels), u16(16), u16(0), u16(0), u32((tr.sampleRate & 0xffff) << 16 >>> 0)];
    if (tr.codec === "opus") {
      const dops = box("dOps", u8(0), u8(tr.channels), u16(tr.preSkip || 312), u32(tr.sampleRate), u16(0), u8(0));
      return box("Opus", ...head, dops);
    }
    return box("mp4a", ...head, esds(tr.description || aacAsc(tr.sampleRate, tr.channels), tr.bitrate || 128000));
  }

  function trak(tr, id, movieScale, offsets) {
    const s = tr.samples;
    const durTs = s.reduce((a, x) => a + x.dur, 0);
    const durMovie = Math.round(durTs / tr.timescale * movieScale);
    const isV = tr.kind === "video";
    // stts: run-length of sample durations
    const stts = []; for (const x of s) { const l = stts[stts.length - 1]; if (l && l[1] === x.dur) l[0]++; else stts.push([1, x.dur]); }
    const sttsBox = full("stts", 0, 0, u32(stts.length), ...stts.map(([c, d]) => cat([u32(c), u32(d)])));
    const needCtts = s.some(x => x.cto);
    const cttsBox = needCtts ? full("ctts", 1, 0, u32(s.length), ...s.map(x => cat([u32(1), i32(x.cto)]))) : new Uint8Array(0);
    const keys = s.map((x, i) => x.key ? i + 1 : 0).filter(Boolean);
    const stssBox = isV ? full("stss", 0, 0, u32(keys.length), ...keys.map(k => u32(k))) : new Uint8Array(0);
    const stbl = box("stbl",
      full("stsd", 0, 0, u32(1), sampleEntry(tr)),
      sttsBox, cttsBox, stssBox,
      full("stsc", 0, 0, u32(1), u32(1), u32(1), u32(1)),
      full("stsz", 0, 0, u32(0), u32(s.length), ...s.map(x => u32(x.data.length))),
      full("stco", 0, 0, u32(s.length), ...offsets.map(o => u32(o))));
    const minf = box("minf",
      isV ? full("vmhd", 0, 1, zeros(8)) : full("smhd", 0, 0, zeros(4)),
      box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
      stbl);
    const mdia = box("mdia",
      full("mdhd", 0, 0, u32(0), u32(0), u32(tr.timescale), u32(durTs), u16(0x55c4), u16(0)),
      full("hdlr", 0, 0, u32(0), str(isV ? "vide" : "soun"), zeros(12), str(isV ? "VideoHandler\0" : "SoundHandler\0")),
      minf);
    const tkhd = full("tkhd", 0, 3, u32(0), u32(0), u32(id), u32(0), u32(durMovie), zeros(8), u16(0), u16(isV ? 0 : 1),
      u16(isV ? 0 : 0x0100), u16(0), MATRIX, u32(isV ? tr.width << 16 : 0), u32(isV ? tr.height << 16 : 0));
    return { box: box("trak", tkhd, mdia), durMovie };
  }

  // tracks: [{kind, timescale, samples:[{data, dur, key, cto}], ...}] → Blob (moov first, so it starts playing instantly)
  function write(tracks) {
    tracks = tracks.filter(tr => tr.samples.length);
    const ftyp = box("ftyp", str("isom"), u32(512), str("isom"), str("iso2"), str("avc1"), str("mp41"));
    const movieScale = 1000;
    const build = base => {
      let off = base;
      const traks = tracks.map((tr, i) => {
        const offsets = tr.samples.map(x => { const o = off; off += x.data.length; return o; });
        return trak(tr, i + 1, movieScale, offsets);
      });
      const dur = Math.max(...traks.map(x => x.durMovie));
      const mvhd = full("mvhd", 0, 0, u32(0), u32(0), u32(movieScale), u32(dur), u32(0x00010000), u16(0x0100), zeros(10), MATRIX, zeros(24), u32(tracks.length + 1));
      return box("moov", mvhd, ...traks.map(x => x.box));
    };
    const moovSize = build(0).length;
    const mdatSize = tracks.reduce((a, tr) => a + tr.samples.reduce((b, x) => b + x.data.length, 0), 0);
    const moov = build(ftyp.length + moovSize + 8);
    const parts = [ftyp, moov, u32(mdatSize + 8), str("mdat")];
    for (const tr of tracks) for (const x of tr.samples) parts.push(x.data);
    return new Blob(parts, { type: "video/mp4" });
  }
  return { write };
})();

const WcEncoder = (() => {
  const VIDEO_CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42002a"];
  const supported = () => typeof VideoEncoder === "function" && typeof VideoFrame === "function";

  async function pickVideo(W, H, bitrate) {
    for (const codec of VIDEO_CODECS) {
      for (const hw of ["prefer-hardware", "no-preference"]) {
        const cfg = { codec, width: W, height: H, bitrate, framerate: 30, avc: { format: "avc" }, hardwareAcceleration: hw };
        try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) {}
      }
    }
    return null;
  }
  async function pickAudio(sampleRate, channels) {
    if (typeof AudioEncoder !== "function" || typeof AudioData !== "function") return null;
    const tries = [
      { codec: "mp4a.40.2", sampleRate, numberOfChannels: channels, bitrate: 160000 },
      { codec: "opus", sampleRate: 48000, numberOfChannels: channels, bitrate: 128000 }
    ];
    for (const cfg of tries) {
      try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) return cfg; } catch (e) {}
    }
    return null;
  }

  function resample(ch, from, to) {
    if (from === to) return ch;
    const ratio = from / to, n = Math.floor(ch.length / ratio), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i * ratio, j = Math.floor(x), f = x - j;
      out[i] = (ch[j] || 0) * (1 - f) + (ch[j + 1] || 0) * f;
    }
    return out;
  }

  // Video session: add canvas frames with exact output timestamps (seconds).
  // Bitrate: 8 Mbps at 1080p (platform recommendation); videos over 3 minutes get 6 Mbps to stay light.
  function bitrateFor(W, seconds) {
    const long = seconds > 180;
    return W >= 1080 ? (long ? 6_000_000 : 8_000_000) : (long ? 4_000_000 : 5_000_000);
  }
  async function create(W, H, seconds) {
    if (!supported()) return null;
    const cfg = await pickVideo(W, H, bitrateFor(W, seconds || 0));
    if (!cfg) return null;
    const samples = [];
    let description = null, error = null;
    const enc = new VideoEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !description) {
          description = new Uint8Array(meta.decoderConfig.description instanceof ArrayBuffer ? meta.decoderConfig.description : meta.decoderConfig.description.buffer.slice(0));
        }
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
        samples.push({ data, ts: chunk.timestamp, key: chunk.type === "key" });
      },
      error: e => { error = e; }
    });
    enc.configure(cfg);
    let lastTs = -1e9, lastKey = -1e9, count = 0;

    return {
      // Returns false if the frame was skipped (encoder busy or not newer than the previous one).
      add(canvas, tSec) {
        if (error) throw error;
        const ts = Math.round(tSec * 1e6);
        if (ts - lastTs < 10000) return false; // keep frames at least 10 ms apart
        if (enc.encodeQueueSize > 6 && ts - lastKey < 900000) return false; // phone is busy: drop a frame, never corrupt
        const key = count === 0 || ts - lastKey >= 1_000_000;
        const frame = new VideoFrame(canvas, { timestamp: ts });
        enc.encode(frame, { keyFrame: key });
        frame.close();
        if (key) lastKey = ts;
        lastTs = ts; count++;
        return true;
      },
      // pcm: { sampleRate, channels: [Float32Array, ...] } covering the whole output, or null.
      async finish(endSec, pcm) {
        await enc.flush();
        enc.close();
        if (error) throw error;
        if (!samples.length || !description) throw new Error("no video frames");
        samples.sort((a, b) => a.ts - b.ts); // encoders here do not reorder frames; this keeps order safe
        const TS = 90000;
        const endTs = Math.max(Math.round(endSec * 1e6), samples[samples.length - 1].ts + 1);
        const vSamples = samples.map((s, i) => {
          const next = i + 1 < samples.length ? samples[i + 1].ts : endTs;
          return { data: s.data, key: s.key, dur: Math.max(1, Math.round((next - s.ts) * TS / 1e6)) };
        });
        // first sample must start at 0
        if (samples[0].ts > 0) vSamples[0].dur += Math.round(samples[0].ts * TS / 1e6);
        const tracks = [{ kind: "video", timescale: TS, width: W, height: H, description, samples: vSamples }];
        if (pcm && pcm.channels.length) {
          try { const a = await encodeAudio(pcm); if (a) tracks.push(a); } catch (e) { /* keep the video without sound */ }
        }
        return Mp4.write(tracks);
      },
      close() { try { enc.close(); } catch (e) {} }
    };
  }

  async function encodeAudio(pcm) {
    const channels = Math.min(2, pcm.channels.length);
    const cfg = await pickAudio(pcm.sampleRate, channels);
    if (!cfg) return null;
    const sr = cfg.sampleRate;
    const chs = pcm.channels.slice(0, channels).map(c => resample(c, pcm.sampleRate, sr));
    const total = chs[0].length;
    const out = [];
    let description = null, error = null;
    const enc = new AudioEncoder({
      output: (chunk, meta) => {
        if (meta && meta.decoderConfig && meta.decoderConfig.description && !description) {
          const d = meta.decoderConfig.description;
          description = new Uint8Array(d instanceof ArrayBuffer ? d : d.buffer.slice(0));
        }
        const data = new Uint8Array(chunk.byteLength); chunk.copyTo(data);
        out.push({ data, ts: chunk.timestamp, dur: chunk.duration });
      },
      error: e => { error = e; }
    });
    enc.configure(cfg);
    const BLOCK = 4096;
    for (let o = 0; o < total; o += BLOCK) {
      const n = Math.min(BLOCK, total - o);
      const buf = new Float32Array(n * channels);
      for (let c = 0; c < channels; c++) buf.set(chs[c].subarray(o, o + n), c * n);
      const ad = new AudioData({ format: "f32-planar", sampleRate: sr, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round(o / sr * 1e6), data: buf });
      enc.encode(ad); ad.close();
      if (enc.encodeQueueSize > 20) await new Promise(r => setTimeout(r, 0));
    }
    await enc.flush(); enc.close();
    if (error || !out.length) return null;
    const isOpus = cfg.codec === "opus";
    const timescale = sr;
    const samples = out.map((s, i) => {
      let dur = s.dur ? Math.round(s.dur * sr / 1e6) : 0;
      if (!dur) dur = i + 1 < out.length ? Math.round((out[i + 1].ts - s.ts) * sr / 1e6) : (isOpus ? 960 : 1024);
      return { data: s.data, dur: Math.max(1, dur), key: true };
    });
    let asc = null;
    if (!isOpus) asc = description && description.length <= 8 ? description : null;
    return { kind: "audio", codec: isOpus ? "opus" : "aac", timescale, sampleRate: sr, channels, bitrate: cfg.bitrate, description: asc, preSkip: 312, samples };
  }

  // iOS 18 and older have the video encoder but no audio encoder: callers then keep the old path so sound is not lost.
  const audioOk = async (sr = 48000) => !!(await pickAudio(sr, 2));
  return { bitrateFor, supported, create, audioOk };
})();
