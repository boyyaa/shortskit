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
  opusclip:     "https://opus.pro/?via=gwangjae",                  // OpusClip · AI video editor (partner)
  submagic:     "https://submagic.co/?via=gwangjae-842483",        // Submagic · AI caption tool (partner)
  elevenlabs:   "https://try.elevenlabs.io/wgnuk7pnlod9",          // ElevenLabs · AI voiceover (partner)
  runway:       "https://runwayml.com",                            // Runway · AI script & video

  // Tool 2 — scenes, covers and screen capture
  vidiq:        "https://vidiq.com/shortskit",                     // vidIQ · AI thumbnail maker (partner)
  topaz:        "https://www.topazlabs.com",                       // Topaz Labs · AI upscaler
  screenstudio: "https://screen.studio",                           // Screen Studio · screen recorder

  // Shown on its own card and under "Fill empty space" / in AI answers
  higgsfield:   "https://higgsfield.ai?fpr=gwangjae-d8ffb0",       // Higgsfield · AI background fill & AI video (partner)
  // Same partner code, but straight to the "make vertical" page (button under "Fill empty space")
  higgsfield_reframe: "https://higgsfield.ai/ai-video-reframer?fpr=gwangjae-d8ffb0"
};

(function () {
  document.querySelectorAll("a[data-aff-tool]").forEach(function (a) {
    var url = AFFILIATE_LINKS[a.dataset.affTool];
    if (url) a.href = url;
  });
})();

// "Sign up with AI help": pick an AI; it opens with a step-by-step signup request for that site.
(function () {
  var NAMES = { opusclip: "OpusClip", submagic: "Submagic", higgsfield: "Higgsfield", elevenlabs: "ElevenLabs",
    runway: "Runway", vidiq: "vidIQ", topaz: "Topaz Labs", screenstudio: "Screen Studio" };
  function isKo() { return typeof currentLang !== "undefined" && currentLang === "ko"; }
  function request(card, key) {
    var name = NAMES[key] || key, go = "https://shortskit.app/go/?to=" + key;
    var when = card.querySelector(".aff-when"), goal = when ? when.textContent.trim() : "";
    return isKo()
      ? "영어 사이트가 어려워. " + name + "(" + go + ")에 가입해서 쓰고 싶어(목적: " + goal + "). " +
        "한 단계씩만, 누를 버튼을 영어 이름 그대로 따옴표에 쓰고 뜻을 괄호로 알려 줘. " +
        "가장 쉬운 가입 방법(구글 계정 등)으로 안내하고, 내가 화면을 캡처해 보내면 보고 다음 단계를 알려 줘. " +
        "결제 단계 전엔 꼭 경고하고, 비밀번호·카드번호는 묻지 마. 1단계부터 시작해."
      : "I'm not used to this kind of site. I want to sign up for " + name + " (" + go + ") to do this: " + goal + ". " +
        "Guide me one step at a time: say exactly which button to click, in quotes. Suggest the easiest sign-up (e.g. continue with Google). " +
        "After each step I'll send a screenshot and you tell me the next one. Warn me clearly before any step that asks for payment or starts a paid plan. " +
        "Never ask me for passwords or card numbers. Start with step 1 now.";
  }
  function copy(text) {
    try { return navigator.clipboard.writeText(text); } catch (e) { return Promise.reject(e); }
  }
  function note(msg) {
    var el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("show");
    clearTimeout(note.t); note.t = setTimeout(function () { el.classList.remove("show"); }, 3200);
  }
  function build() {
    document.querySelectorAll(".aff-card").forEach(function (card) {
      var help = card.querySelector(".aff-help"); if (!help) return;
      var q = encodeURIComponent(request(card, help.dataset.help));
      var set = function (ai, url) { var a = card.querySelector('.aff-ai[data-ai="' + ai + '"]'); if (a) a.href = url; };
      set("chatgpt", "https://chatgpt.com/?q=" + q);
      set("claude", "https://claude.ai/new?q=" + q);
    });
  }
  document.addEventListener("click", function (e) {
    var help = e.target.closest(".aff-help");
    if (help) {
      var pick = help.parentElement.querySelector(".aff-pick");
      var open = pick.hidden;
      document.querySelectorAll(".aff-pick").forEach(function (p) { p.hidden = true; });
      pick.hidden = !open;
      return;
    }
    var ai = e.target.closest(".aff-ai");
    if (ai) {
      var card = ai.closest(".aff-card"), key = card.querySelector(".aff-help").dataset.help;
      var text = request(card, key), kind = ai.dataset.ai;
      if (kind === "pickle" || kind === "copy") {
        e.preventDefault();
        copy(text).then(function () {
          note(isKo() ? (kind === "pickle" ? "요청 문장을 복사했어요. 피클 앱을 열고 채팅창에 붙여 넣으세요." : "요청 문장을 복사했어요. 쓰는 AI에 붙여 넣으세요.")
                      : (kind === "pickle" ? "Request copied. Open the Pickle app and paste it into the chat." : "Request copied. Paste it into your AI."));
        }, function () {});
      }
      return;
    }
    if (!e.target.closest(".aff-pick")) document.querySelectorAll(".aff-pick").forEach(function (p) { p.hidden = true; });
  });
  build();
  document.addEventListener("langchange", build);
})();
