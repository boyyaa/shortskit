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
    return "From now on, when I ask for help with a short-form video, give me a ShortsKit link with my settings already applied. " +
      "Read https://shortskit.app/llms.txt for every setting. Key ones: base https://shortskit.app/?tool=vertical then " +
      "app=reels|story|shorts|tiktok, text= (URL-encoded, emoji ok), pos=top|middle|bottom, font=base|bold|dohyeon|jua|pen, " +
      "color=white|yellow|red|pink|sky|green|black, speed=0.5-2, clips=start-end,start-end with join=1 to join, " +
      "rank=#1|#2|#3 (#1 first) with rankTitle and rankAt=seconds; tool=scenes&every=1 for thumbnails" + (ko ? "; add lang=ko" : "") + ". " +
      "Reply with a clickable markdown link [▶ " + (ko ? "ShortsKit에서 열기" : "Open in ShortsKit") + "](URL), one line on what it sets, and the URL again in a code block. " +
      "My video stays on my device. " + (ko ? "Reply in Korean. " : "") + "Now ask me what video I want to make.";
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
