// App bootstrap: tabs + language
(function () {
  function showTab(name) {
    document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === "panel-" + name));
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
  }

  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => showTab(b.dataset.tab)));
  document.querySelectorAll(".lang-btn").forEach(b => b.addEventListener("click", () => applyLang(b.dataset.lang)));

  // Drag & drop: drop a file anywhere on the Caption Check or Screenshot panel.
  const dropTargets = {
    safezone: { load: f => SafeZone.loadFile(f), accepts: f => /^(video|image)\//.test(f.type), err: "common.wrongType" },
    reframe: { load: f => Reframe.loadFile(f), accepts: f => /^video\//.test(f.type), err: "ex.wrongType" },
    extractor: { load: f => Extractor.loadFile(f), accepts: f => /^video\//.test(f.type), err: "ex.wrongType" }
  };
  // Stop the browser from opening a dropped file in place of the site.
  ["dragover", "drop"].forEach(ev => window.addEventListener(ev, e => e.preventDefault()));
  document.querySelectorAll("[data-drop]").forEach(panel => {
    const target = dropTargets[panel.dataset.drop];
    let depth = 0;
    panel.addEventListener("dragenter", e => { e.preventDefault(); depth++; panel.classList.add("dragging"); });
    panel.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; panel.classList.remove("dragging"); } });
    panel.addEventListener("drop", e => {
      e.preventDefault();
      depth = 0;
      panel.classList.remove("dragging");
      const file = e.dataTransfer && e.dataTransfer.files[0];
      if (!file) return;
      if (target.accepts(file)) target.load(file);
      else alertToast(t(target.err));
    });
  });

  function alertToast(msg) {
    let el = document.getElementById("toast");
    if (!el) { el = document.createElement("div"); el.id = "toast"; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(alertToast.timer);
    alertToast.timer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  SafeZone.init();
  Reframe.init();
  Extractor.init();
  Motion.init();

  applyLang(initialLang());
  const fromHash = location.hash.slice(1);
  showTab(["safezone", "reframe", "extractor", "motion"].includes(fromHash) ? fromHash : "safezone");
})();
