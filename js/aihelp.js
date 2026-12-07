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
    return "Help me with short-form videos using ShortsKit. First read https://shortskit.app/llms.txt and follow its 'Guided menu': " +
      "ask about every option, one step at a time, as numbered choices I answer with one number (add 'type my own' only where free text fits, e.g. hook lines, never for app/font/colour), using the same names as the site's buttons. " +
      "If you can't open it: base https://shortskit.app/?tool=vertical with app=reels|story|shorts|tiktok, text=, pos=top|middle|bottom, " +
      "font=base|bold|dohyeon|jua|pen, color=white|yellow|red|pink|sky|green|black, style=outline|box|shadow, size=s|m|l, speed=0.5-2, " +
      "clips=start-end,... (join=1 to join), rank=#1|#2|... (a ranking text board over my own video) with rankAt=seconds; chart=name:number|... (bar chart over my video) with chartAt=seconds per bar; zoom=whole only for horizontal videos; track=1 makes the crop follow the person; tool=scenes&every=1 for stills" +
      (ko ? "; add lang=ko" : "") + ". " +
      "Adding the video, fine-cutting, picking scenes and saving happen on the site; ShortsKit can't shorten videos automatically. " +
      "Reply with a clickable link [▶ " + (ko ? "ShortsKit에서 열기" : "Open in ShortsKit") + "](URL), one line on what it sets, and the URL in a code block. " +
      "My video stays on my device. " + (ko ? "Reply in Korean. " : "") +
      "Start now: 1 make a video vertical, 2 add a hook line, 3 ranking board or bar chart on my video, 4 cut parts, 5 save stills/thumbnail.";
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
