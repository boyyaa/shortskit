// Realistic (but generic, logo-free) mock-ups of each app's UI, placed using the
// measured SAFE_ZONES so what you see matches where the real buttons sit.
const Overlay = (() => {
  // Simple stroke icons (generic shapes, no brand marks)
  const I = {
    heart: '<path d="M12 20.5s-7.5-4.6-9.3-9.3C1.4 7.8 3.6 4.5 7 4.5c2 0 3.6 1.2 5 3 1.4-1.8 3-3 5-3 3.4 0 5.6 3.3 4.3 6.7C19.5 15.9 12 20.5 12 20.5z"/>',
    comment: '<path d="M20.5 12a8.5 8.5 0 0 1-12.6 7.4L3.5 20.5l1.2-4.2A8.5 8.5 0 1 1 20.5 12z"/>',
    send: '<path d="M21.5 3.5 10.5 13.5M21.5 3.5l-6.5 17-4.5-7-7-4.5z"/>',
    repost: '<path d="M17 2.5l3.5 3.5L17 9.5"/><path d="M3.5 11.5V10a4 4 0 0 1 4-4h13"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 12.5V14a4 4 0 0 1-4 4h-13"/>',
    bookmark: '<path d="M19 21.5l-7-5-7 5V4.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    share: '<path d="M13.5 4.5 21 11.5l-7.5 7v-4C8 14.5 4.5 16 3 20c.5-6 4-10.5 10.5-11z"/>',
    thumbUp: '<path d="M7 10.5v10H3.5v-10zM7 10.5l4-8c1.7 0 2.8 1.4 2.4 3l-.9 3.5h6a2 2 0 0 1 2 2.4l-1.6 7.2a2 2 0 0 1-2 1.4H7"/>',
    thumbDown: '<path d="M17 13.5v-10h3.5v10zM17 13.5l-4 8c-1.7 0-2.8-1.4-2.4-3l.9-3.5h-6a2 2 0 0 1-2-2.4l1.6-7.2a2 2 0 0 1 2-1.4H17"/>',
    remix: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v9M7.5 12h9"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20.5 20.5-5.3-5.3"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    moreV: '<circle cx="12" cy="5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="12" cy="19" r="1.3"/>',
    camera: '<path d="M3.5 8.5a2 2 0 0 1 2-2h2l1.5-2h6l1.5 2h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="3.5"/>',
    close: '<path d="M5 5l14 14M19 5 5 19"/>',
    back: '<path d="M15 4.5 7.5 12l7.5 7.5"/>',
    note: '<path d="M9 18.5V5.5l11-2v13"/><circle cx="6.5" cy="18.5" r="2.5"/><circle cx="17.5" cy="16.5" r="2.5"/>'
  };
  const icon = (name, fill) =>
    `<svg viewBox="0 0 24 24" class="mk-ico" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${I[name]}</svg>`;

  const L = {
    en: { user: "your_name", caption: "This is where your caption shows up… ", more: "more", audio: "Original audio",
          follow: "Follow", subscribe: "Subscribe", title: "Your Shorts title goes here #shorts", message: "Send message",
          following: "Following", foryou: "For You", sound: "original sound", reels: "Reels", time: "3h",
          dislike: "Dislike", share: "Share", remix: "Remix" },
    ko: { user: "your_name", caption: "여기에 캡션이 표시돼요… ", more: "더 보기", audio: "오리지널 오디오",
          follow: "팔로우", subscribe: "구독", title: "쇼츠 제목이 여기에 들어가요 #shorts", message: "메시지 보내기",
          following: "팔로잉", foryou: "추천", sound: "오리지널 사운드", reels: "릴스", time: "3시간",
          dislike: "싫어요", share: "공유", remix: "리믹스" }
  };

  const zone = (platform, key) => SAFE_ZONES[platform].find(z => z.key === key);
  const box = z => `left:${z.x}%;top:${z.y}%;width:${z.w}%;height:${z.h}%`;
  const btn = (name, label, fill) => `<div class="mk-btn">${icon(name, fill)}${label !== undefined ? `<span>${label}</span>` : ""}</div>`;
  const avatar = cls => `<span class="mk-avatar ${cls || ""}"></span>`;

  function reels(s) {
    const top = zone("reels", "zone.top"), r = zone("reels", "zone.buttons"), b = zone("reels", "zone.caption");
    return `
      <div class="mk-top" style="${box(top)}"><b class="mk-title">${s.reels}</b><span class="mk-sp"></span>${icon("camera")}</div>
      <div class="mk-col" style="${box(r)}">${btn("heart", "1.2K")}${btn("comment", "328")}${btn("repost", "56")}${btn("send", "1,024")}${btn("bookmark")}<div class="mk-btn"><span class="mk-audio"></span></div></div>
      <div class="mk-info" style="${box(b)}">
        <div class="mk-row">${avatar()}<b>${s.user}</b><span class="mk-pill mk-outline">${s.follow}</span></div>
        <div class="mk-cap">${s.caption}<span class="mk-dim">${s.more}</span></div>
        <div class="mk-cap mk-small">${icon("note")} ${s.user} · ${s.audio}</div>
      </div>`;
  }

  function story(s) {
    const top = zone("story", "zone.top"), b = zone("story", "zone.reply");
    return `
      <div class="mk-top mk-story-top" style="${box(top)}">
        <div class="mk-progress"><i></i><i></i></div>
        <div class="mk-row">${avatar()}<b>${s.user}</b><span class="mk-dim">${s.time}</span><span class="mk-sp"></span>${icon("more")}${icon("close")}</div>
      </div>
      <div class="mk-reply" style="${box(b)}"><span class="mk-input">${s.message}</span>${icon("heart")}${icon("send")}</div>`;
  }

  function shorts(s) {
    const top = zone("shorts", "zone.top"), r = zone("shorts", "zone.buttons"), b = zone("shorts", "zone.caption");
    return `
      <div class="mk-top" style="${box(top)}">${icon("back")}<span class="mk-sp"></span>${icon("search")}${icon("moreV")}</div>
      <div class="mk-col" style="${box(r)}">${btn("thumbUp", "1.2K", false)}${btn("thumbDown", s.dislike)}${btn("comment", "328")}${btn("share", s.share)}${btn("remix", s.remix)}<div class="mk-btn"><span class="mk-audio mk-square"></span></div></div>
      <div class="mk-info" style="${box(b)}">
        <div class="mk-row">${avatar()}<b>@${s.user}</b><span class="mk-pill mk-solid">${s.subscribe}</span></div>
        <div class="mk-cap">${s.title}</div>
        <div class="mk-cap mk-small">${icon("note")} ${s.audio}</div>
      </div>`;
  }

  function tiktok(s) {
    const top = zone("tiktok", "zone.top"), r = zone("tiktok", "zone.buttons"), b = zone("tiktok", "zone.caption");
    return `
      <div class="mk-top" style="${box(top)}"><span class="mk-sp"></span><span class="mk-tabs"><span class="mk-dim">${s.following}</span><b class="mk-on">${s.foryou}</b></span><span class="mk-sp"></span>${icon("search")}</div>
      <div class="mk-col" style="${box(r)}"><div class="mk-btn">${avatar("mk-big mk-plus")}</div>${btn("heart", "1.2K", true)}${btn("comment", "328", true)}${btn("bookmark", "1,024", true)}${btn("share", "512", true)}<div class="mk-btn"><span class="mk-audio mk-disc"></span></div></div>
      <div class="mk-info" style="${box(b)}">
        <div class="mk-row"><b>${s.user}</b></div>
        <div class="mk-cap">${s.caption}#fyp #shorts</div>
        <div class="mk-cap mk-small">${icon("note")} ${s.sound} - ${s.user}</div>
      </div>`;
  }

  function boxes(platform) {
    return SAFE_ZONES[platform].map(zd =>
      `<div class="zone ${platform}" style="${box(zd)};background:color-mix(in srgb,currentColor 22%,transparent)"></div>`).join("");
  }

  function grid(opacity) {
    return [[0, GRID_CUT], [100 - GRID_CUT, GRID_CUT]].map(([y, h], i) =>
      `<div class="zone grid" data-label="${t("zone.gridcut")}" style="left:0;top:${y}%;width:100%;height:${h}%;border:none;background:rgba(250,204,21,${opacity})"></div>`
      + `<div class="grid-line" style="top:${i ? y : h}%"></div>`).join("");
  }

  // opts: { platform, showGrid, showBoxes, strength (0..1) }
  function render(el, opts) {
    const s = L[currentLang] || L.en;
    const p = opts.platform;
    const ui = { reels, story, shorts, tiktok }[p];
    el.innerHTML =
      `<div class="mk mk-${p}" style="--mk-a:${opts.strength}">`
      + (p === "story" ? "" : '<div class="mk-shade"></div>')
      + (opts.showBoxes ? boxes(p) : "")
      + (ui ? ui(s) : "")
      + `</div>`
      + (opts.showGrid ? grid(0.35) : "");
  }

  return { render };
})();
