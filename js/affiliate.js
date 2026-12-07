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

// "Sign up with AI help": opens ChatGPT with a step-by-step guide request for that site.
(function () {
  var NAMES = { opusclip: "OpusClip", submagic: "Submagic", higgsfield: "Higgsfield", elevenlabs: "ElevenLabs",
    runway: "Runway", vidiq: "vidIQ", topaz: "Topaz Labs", screenstudio: "Screen Studio" };
  function build() {
    var ko = (typeof currentLang !== "undefined" && currentLang === "ko");
    document.querySelectorAll("a.aff-help[data-help]").forEach(function (a) {
      var key = a.dataset.help, name = NAMES[key] || key;
      var go = "https://shortskit.app/go/?to=" + key;
      var card = a.closest(".aff-card"), when = card && card.querySelector(".aff-when");
      var goal = when ? when.textContent.trim() : "";
      var q = ko
        ? "영어 사이트가 어려워. " + name + "(" + go + ")에 가입해서 쓰고 싶어(목적: " + goal + "). " +
          "한 단계씩만, 누를 버튼을 영어 이름 그대로 따옴표에 쓰고 뜻을 괄호로 알려 줘. " +
          "가장 쉬운 가입 방법(구글 계정 등)으로 안내하고, 내가 화면을 캡처해 보내면 보고 다음 단계를 알려 줘. " +
          "결제 단계 전엔 꼭 경고하고, 비밀번호·카드번호는 묻지 마. 1단계부터 시작해."
        : "I'm not used to this kind of site. I want to sign up for " + name + " (" + go + ") to do this: " + goal + ". " +
          "Guide me one step at a time: say exactly which button to click, in quotes. Suggest the easiest sign-up (e.g. continue with Google). " +
          "After each step I'll send a screenshot and you tell me the next one. Warn me clearly before any step that asks for payment or starts a paid plan. " +
          "Never ask me for passwords or card numbers. Start with step 1 now.";
      a.href = "https://chatgpt.com/?q=" + encodeURIComponent(q);
    });
  }
  build();
  document.addEventListener("langchange", build);
})();
