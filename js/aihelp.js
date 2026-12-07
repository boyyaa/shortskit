// "Use with AI" window: copy a prompt that teaches any AI assistant to build ShortsKit links.
(function () {
  const $ = id => document.getElementById(id);
  const modal = $("ai-modal");
  const open = () => { modal.hidden = false; };
  const close = () => { modal.hidden = true; $("ai-copy").textContent = t("ai.copy"); };
  $("ai-open").addEventListener("click", open);
  $("ai-close").addEventListener("click", close);
  modal.addEventListener("click", e => { if (e.target === modal) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) close(); });
  // One click into ChatGPT / Claude with a short starter message (links can't carry the full prompt).
  function starter() {
    const ko = currentLang === "ko";
    // Button names as they appear on the site, so the AI's choices match what people see later.
    const names = ko
      ? "app 릴스/스토리/쇼츠/틱톡; mode 꽉 채우기(crop)/전체 보이기 + 흐린 배경(blur); fill 흐린 배경 ⭐추천(soft)/단색 배경(color); " +
        "pos 위/가운데/아래 자막(top/middle/bottom); font 기본/굵게/깔끔/귀여운/손글씨(base/bold/dohyeon/jua/pen); style 기본/박스/그림자(outline/box/shadow)"
      : "app Reels/Story/Shorts/TikTok; fit Fill & crop(mode=crop)/Show all + blur(mode=blur); fill Blurred video ⭐(fill=soft)/Solid color(color); " +
        "pos Top/Middle/Subtitle(top|middle|bottom); font Basic/Bold/Neat/Cute/Handwriting(base|bold|dohyeon|jua|pen); style Outline/Box/Shadow; size s|m|l";
    return "Make Shorts with ShortsKit. Follow the Guided menu in https://shortskit.app/llms.txt: one step at a time, numbered choices, " +
      "using these site button names: " + names + ". " +
      "'Type my own' only for free text, never for fixed choices or yes/no. " +
      "Link: https://shortskit.app/?tool=vertical&app=&text=&pos=&font=&color=(white|yellow|red|pink|sky|green|black)&style=&size=(s|m|l)&speed=&clips=a-b,c-d&join=1" +
      "&rank=a|b|c&rankAt=&chart=name:num|..&chartAt=&track=1(follow person); zoom=whole only if horizontal; tool=scenes&every=1" +
      (ko ? "; lang=ko" : "") + ". " +
      "Adding, fine-cutting and saving happen on the site; no auto-shortening. " +
      "Reply with [▶ " + (ko ? "ShortsKit에서 열기" : "Open in ShortsKit") + "](URL), one line on what it sets, and the URL in a code block. My video stays on my device. " +
      (ko ? "Reply in Korean. " : "") +
      "Start: 1 horizontal→vertical 2 hook line 3 ranking/chart 4 cut 5 stills.";
  }
  function updateLaunch() {
    const q = encodeURIComponent(starter());
    $("ai-chatgpt").href = "https://chatgpt.com/?q=" + q;
    $("ai-claude").href = "https://claude.ai/new?q=" + q;
  }
  updateLaunch();
  document.addEventListener("langchange", updateLaunch);

  $("ai-copy").addEventListener("click", async () => {
    const ta = modal.querySelector(`.ai-prompt[lang="${currentLang}"]`) || modal.querySelector(".ai-prompt");
    try { await navigator.clipboard.writeText(ta.value); }
    catch (e) { ta.select(); document.execCommand && document.execCommand("copy"); }
    $("ai-copy").textContent = t("ai.copied");
  });
})();
