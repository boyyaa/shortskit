// 3. 0-Cost Motion Graphic Builder
// Each template produces a fully self-contained HTML document (no external requests),
// used for the live preview, the full-screen player, and the HTML download.
const Motion = (() => {
  let type = "counter";
  const $ = id => document.getElementById(id);
  const num = (id, d = 0) => { const n = parseFloat($(id).value); return Number.isFinite(n) ? n : d; };

  function shell({ bg, fg, accent, title, css, body, script }) {
    return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
html,body{margin:0;height:100%;background:${bg};overflow:hidden;cursor:pointer}
body{display:grid;place-items:center;font-family:system-ui,-apple-system,"Segoe UI","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:${fg}}
.stage{position:relative;height:100vh;width:min(100vw,56.25vh);container-type:size;overflow:hidden;background:${bg}}
.title{position:absolute;left:8cqw;right:8cqw;top:14cqh;font-size:6.5cqw;font-weight:800;text-align:center;line-height:1.25;
  opacity:0;transform:translateY(2cqh);transition:opacity .6s ease,transform .6s ease}
.go .title{opacity:1;transform:none}
:root{--accent:${accent};--fg:${fg}}
${css}
</style></head>
<body><div class="stage" id="stage">${body}</div>
<script>
(function(){
var stage=document.getElementById('stage');
function ease(t){return 1-Math.pow(1-t,3)}
${script}
function restart(){stage.classList.remove('go');void stage.offsetWidth;stage.classList.add('go');play();}
document.addEventListener('click',restart);
setTimeout(restart,300);
})();
<\/script></body></html>`;
  }

  function counter(c) {
    const from = num("c-from"), to = num("c-to", 100);
    const decimals = Math.max(decimalsOf(from), decimalsOf(to));
    return shell({ ...c, title: $("c-title").value,
      css: `.num{position:absolute;left:0;right:0;top:40cqh;text-align:center;font-size:17cqw;font-weight:900;
        font-variant-numeric:tabular-nums;color:var(--accent);letter-spacing:-.02em}
        .bar{position:absolute;left:20cqw;right:20cqw;top:62cqh;height:1.2cqh;border-radius:99px;background:rgba(127,127,127,.25);overflow:hidden}
        .bar i{display:block;height:100%;width:0;background:var(--accent);border-radius:99px}`,
      body: `<div class="title">${escapeHtml($("c-title").value)}</div><div class="num" id="n"></div><div class="bar"><i id="b"></i></div>`,
      script: `var from=${from},to=${to},dur=${c.dur},dec=${decimals},pre=${JSON.stringify($("c-prefix").value)},suf=${JSON.stringify($("c-suffix").value)};
var n=document.getElementById('n'),b=document.getElementById('b'),raf;
function fmt(v){return pre+v.toLocaleString(undefined,{minimumFractionDigits:dec,maximumFractionDigits:dec})+suf}
function play(){cancelAnimationFrame(raf);var s=performance.now();
(function f(now){var p=Math.min(1,(now-s)/(dur*1000)),e=ease(p);n.textContent=fmt(from+(to-from)*e);b.style.width=(e*100)+'%';if(p<1)raf=requestAnimationFrame(f)})(s)}
n.textContent=fmt(from);`
    });
  }

  function bars(c) {
    const items = [
      { l: $("b-la").value, v: num("b-va") },
      { l: $("b-lb").value, v: num("b-vb") }
    ];
    return shell({ ...c, title: $("b-title").value,
      css: `.chart{position:absolute;left:12cqw;right:12cqw;top:30cqh;bottom:16cqh;display:flex;gap:10cqw;align-items:flex-end}
        .col{flex:1;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
        .val{font-size:9cqw;font-weight:900;margin-bottom:1.5cqh;font-variant-numeric:tabular-nums}
        .bar{width:100%;height:0;border-radius:3cqw 3cqw 0 0}
        .c0 .bar{background:rgba(127,127,127,.45)} .c1 .bar{background:var(--accent)} .c1 .val{color:var(--accent)}
        .lab{margin-top:2cqh;font-size:5.5cqw;font-weight:700;text-align:center}`,
      body: `<div class="title">${escapeHtml($("b-title").value)}</div><div class="chart">${items.map((it, i) =>
        `<div class="col c${i}"><div class="val" id="v${i}"></div><div class="bar" id="b${i}"></div><div class="lab">${escapeHtml(it.l)}</div></div>`).join("")}</div>`,
      script: `var items=${JSON.stringify(items.map(i => i.v))},dur=${c.dur},suf=${JSON.stringify($("b-suffix").value)},raf;
var max=Math.max.apply(null,items.map(Math.abs))||1,area=document.querySelector('.chart').clientHeight*0.78;
function play(){cancelAnimationFrame(raf);var s=performance.now();
(function f(now){var p=Math.min(1,(now-s)/(dur*1000));
items.forEach(function(v,i){var d=i*0.15,q=Math.max(0,Math.min(1,(p-d)/(1-d))),e=ease(q);
document.getElementById('b'+i).style.height=(Math.abs(v)/max*area*e)+'px';
document.getElementById('v'+i).textContent=Math.round(v*e).toLocaleString()+suf});
if(p<1)raf=requestAnimationFrame(f)})(s)}`
    });
  }

  function timeline(c) {
    const items = $("t-items").value.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 7)
      .map(line => { const [d, ...rest] = line.split("|"); return { d: (d || "").trim(), x: rest.join("|").trim() }; });
    const step = (c.dur / Math.max(items.length, 1)).toFixed(3);
    return shell({ ...c, title: $("t-title").value,
      css: `.list{position:absolute;left:10cqw;right:8cqw;top:28cqh;bottom:8cqh;display:flex;flex-direction:column;justify-content:flex-start;gap:3cqh}
        .list:before{content:"";position:absolute;left:2.2cqw;top:1cqh;bottom:1cqh;width:.8cqw;background:rgba(127,127,127,.3);border-radius:9px}
        .item{position:relative;padding-left:9cqw;opacity:0;transform:translateX(-6cqw)}
        .item:before{content:"";position:absolute;left:0;top:1.2cqh;width:5.2cqw;height:5.2cqw;border-radius:50%;background:var(--accent);box-shadow:0 0 0 1.4cqw rgba(127,127,127,.2)}
        .card{background:rgba(127,127,127,.14);border-radius:3cqw;padding:2cqh 4cqw}
        .d{font-size:4.2cqw;font-weight:800;color:var(--accent)} .x{font-size:5.4cqw;font-weight:700;margin-top:.5cqh}
        .go .item{animation:in .6s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--i) * ${step}s + .3s)}
        @keyframes in{to{opacity:1;transform:none}}`,
      body: `<div class="title">${escapeHtml($("t-title").value)}</div><div class="list">${items.map((it, i) =>
        `<div class="item" style="--i:${i}"><div class="card"><div class="d">${escapeHtml(it.d)}</div><div class="x">${escapeHtml(it.x)}</div></div></div>`).join("")}</div>`,
      script: `function play(){}`
    });
  }

  function decimalsOf(n) { const s = String(n); return s.includes(".") ? Math.min(s.split(".")[1].length, 3) : 0; }

  function build() {
    const durVal = parseFloat(document.querySelector(".m-dur").value);
    const c = { bg: $("m-bg").value, fg: $("m-fg").value, accent: $("m-accent").value,
      dur: Math.min(20, Math.max(0.5, Number.isFinite(durVal) ? durVal : 3)) };
    return ({ counter, bars, timeline })[type](c);
  }

  let timer;
  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => { $("mo-frame").srcdoc = build(); }, 250);
  }

  function setType(nt) {
    type = nt;
    document.querySelectorAll("#mo-type .seg-btn").forEach(b => b.classList.toggle("active", b.dataset.type === nt));
    document.querySelectorAll(".mo-fields").forEach(f => { f.hidden = f.dataset.for !== nt; });
    refresh();
  }

  function playFullscreen() {
    const layer = $("fs-layer");
    $("fs-frame").srcdoc = build();
    layer.hidden = false;
    if (layer.requestFullscreen) layer.requestFullscreen().catch(() => {});
  }
  function closeFullscreen() {
    $("fs-layer").hidden = true;
    $("fs-frame").srcdoc = "";
  }

  function init() {
    document.querySelectorAll("#mo-type .seg-btn").forEach(b => b.addEventListener("click", () => setType(b.dataset.type)));
    document.querySelectorAll("#panel-motion input, #panel-motion textarea").forEach(el => el.addEventListener("input", refresh));
    // The "Seconds" field appears once per style; keep them in sync.
    document.querySelectorAll(".m-dur").forEach(el => el.addEventListener("input", () => {
      document.querySelectorAll(".m-dur").forEach(o => { if (o !== el) o.value = el.value; });
    }));
    $("mo-replay").addEventListener("click", () => { $("mo-frame").srcdoc = build(); });
    $("mo-full").addEventListener("click", playFullscreen);
    $("mo-download").addEventListener("click", () =>
      downloadBlob(new Blob([build()], { type: "text/html" }), `motion_${type}.html`));
    document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) closeFullscreen(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("fs-layer").hidden) closeFullscreen(); });
    setType("counter");
  }
  return { init };
})();
