// App bootstrap: tabs + language
(function () {
  function showTab(name) {
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  }

  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));

  SafeZone.init();
  Extractor.init();
  Motion.init();

  applyLang(initialLang());
  const fromHash = location.hash.slice(1);
  showTab(["safezone", "extractor", "motion"].includes(fromHash) ? fromHash : "safezone");
})();
