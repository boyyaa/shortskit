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
