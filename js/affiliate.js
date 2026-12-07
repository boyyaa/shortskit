// ─────────────────────────────────────────────────────────────────────────────
// Recommended-tools links — the ONLY place you edit when you get a referral link.
//
// Every card in index.html has data-aff-tool="<key>" and an href with the tool's
// official homepage (that href is the no-JavaScript fallback). As soon as this
// file loads, the address below replaces it.
//
// To use your own affiliate / referral link, paste the full address after the
// tool's key, e.g.
//     opusclip: "https://www.opus.pro/?via=your-id",
// Keep https:// and any tracking parameters the program gave you.
// Leave a value empty ("") to keep the card on the official homepage.
//
// The cards also carry rel="noopener noreferrer sponsored" and target="_blank".
// Keep both on every outbound recommended link — Google asks for them on paid
// or affiliate links.
// ─────────────────────────────────────────────────────────────────────────────
const AFFILIATE_LINKS = {
  // Tool 1 — captions, voice and vertical video
  opusclip:     "https://www.opus.pro",        // OpusClip · AI video editor
  submagic:     "https://www.submagic.co",     // Submagic · AI caption tool
  elevenlabs:   "https://elevenlabs.io",       // ElevenLabs · AI voiceover
  runway:       "https://runwayml.com",        // Runway · AI script & video

  // Tool 2 — scenes, covers and screen capture
  vidiq:        "https://vidiq.com",           // vidIQ · AI thumbnail maker
  topaz:        "https://www.topazlabs.com",   // Topaz Labs · AI upscaler
  screenstudio: "https://screen.studio",       // Screen Studio · screen recorder

  // In-tool buttons (show up only when they help)
  higgsfield:   "https://higgsfield.ai/ai-video-reframer" // Higgsfield · AI background fill (under "Fill empty space")
};

(function () {
  document.querySelectorAll("a[data-aff-tool]").forEach(function (a) {
    var url = AFFILIATE_LINKS[a.dataset.affTool];
    if (url) a.href = url;
  });
})();
