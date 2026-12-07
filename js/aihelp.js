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
  $("ai-copy").addEventListener("click", async () => {
    const ta = modal.querySelector(`.ai-prompt[lang="${currentLang}"]`) || modal.querySelector(".ai-prompt");
    try { await navigator.clipboard.writeText(ta.value); }
    catch (e) { ta.select(); document.execCommand && document.execCommand("copy"); }
    $("ai-copy").textContent = t("ai.copied");
  });
})();
