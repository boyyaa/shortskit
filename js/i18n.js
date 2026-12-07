// Simple dictionary-based i18n. Add more languages by adding a key to I18N.
const I18N = {
  en: {
    "tab.safezone": "Caption Check",
    "tab.extractor": "Video Screenshot",
    "tab.motion": "Animated Stats",
    "privacy": "🔒 100% in your browser. Your files are never uploaded.",
    "common.pick": "📁 Choose a video or image",
    "common.drop": "or drag & drop it here",
    "common.dropHere": "Drop to open",
    "common.wrongType": "Please drop a video or image file.",
    "common.pickVideo": "📁 Choose a video",
    "common.more": "More options",

    "sz.title": "Will your captions get covered?",
    "sz.desc": "See where Reels, Shorts and TikTok buttons and captions sit on top of your video — before you post.",
    "sz.step1": "Pick your video or image",
    "sz.step2": "Choose the app",
    "sz.step3": "Keep text out of the colored areas",
    "sz.layers": "Show buttons for",
    "sz.reels": "Instagram Reels",
    "sz.story": "Instagram Story",
    "sz.shorts": "YouTube Shorts",
    "sz.tiktok": "TikTok",
    "sz.grid": "Profile grid: Instagram & TikTok (cut top & bottom)",
    "sz.opacity": "Overlay darkness",
    "sz.hint": "Areas are approximate and vary by phone and app version.",
    "sz.empty": "Your video will appear here",
    "zone.top": "Top bar",
    "zone.caption": "Caption & username",
    "zone.buttons": "Like · comment · share",
    "zone.gridcut": "Cut off on your profile grid",
    "zone.reply": "Reply box",

    "ex.title": "Screenshot any video frame in HD",
    "ex.desc": "Save the last scene — or any scene — as a full-quality image. Great for thumbnails and covers.",
    "ex.step1": "Pick your video",
    "ex.step2": "Press a save button",
    "ex.step3": "Check your Downloads folder",
    "ex.last": "Save the last scene",
    "ex.lastSub": "The final frame of your video",
    "ex.current": "Save the scene I paused on",
    "ex.currentSub": "Pause the video where you want, then press",
    "ex.make": "See the whole video in one image",
    "ex.makeSub": "Scenes from start to end, side by side",
    "ex.sheet": "Which scenes?",
    "ex.modeCount": "Number of scenes",
    "ex.modeInterval": "Every few seconds",
    "ex.count": "How many",
    "ex.interval": "Every (seconds)",
    "ex.willExtract": "{n} scenes will be saved",
    "ex.capped": "{n} scenes will be saved (max {max} — use a bigger number for long videos)",
    "ex.zip": "Save every scene as separate images",
    "ex.zipSub": "Downloads one ZIP file",
    "ex.empty": "Your video will appear here",
    "ex.progress": "Saving {i} / {n}…",
    "ex.working": "Working…",
    "ex.wrongType": "Please drop a video file.",
    "ex.done": "✅ Saved! Check your Downloads folder.",
    "ex.error": "Your browser can't open this video. Try an MP4 file.",

    "mo.title": "Make number & chart animations",
    "mo.desc": "Counting numbers, A-vs-B bar charts and timelines for your Shorts and Reels. Type, play, and screen-record.",
    "mo.step1": "Pick a style",
    "mo.step2": "Type your words and numbers",
    "mo.step3": "Play full screen and record your screen",
    "mo.counter": "🔢 Counting number",
    "mo.bars": "📊 A vs B",
    "mo.timeline": "🗓️ Timeline",
    "mo.label": "Title",
    "mo.from": "Start from",
    "mo.to": "Final number (e.g. 1.2M, 50K, 3,500)",
    "mo.examples": "Quick examples",
    "mo.prefix": "Before number (e.g. $)",
    "mo.suffix": "After number (e.g. +, %)",
    "mo.itemA": "Left name",
    "mo.itemB": "Right name",
    "mo.value": "Number",
    "mo.items": "One per line: date | what happened",
    "mo.bg": "Background",
    "mo.text": "Text",
    "mo.accent": "Highlight",
    "mo.duration": "Seconds",
    "mo.replay": "↻ Replay preview",
    "mo.full": "▶ Play full screen",
    "mo.fullSub": "Start your screen recorder first. Esc to exit.",
    "mo.download": "Save as a web file (HTML)",
    "mo.downloadSub": "Open it later to play again, even offline",

    "ad.label": "Advertisement",
    "aff.title": "Recommended AI tools",
    "footer.about": "About",
    "footer.privacy": "Privacy Policy",
    "footer.contact": "Contact",
    "footer.note": "Free tools for short-form creators. Some links are affiliate links."
  },
  ko: {
    "tab.safezone": "자막 가림 체크",
    "tab.extractor": "영상 장면 캡처",
    "tab.motion": "숫자·그래프 영상",
    "privacy": "🔒 모든 작업은 내 브라우저 안에서만 처리돼요. 파일은 업로드되지 않아요.",
    "common.pick": "📁 영상 또는 사진 선택",
    "common.drop": "또는 여기에 끌어다 놓기",
    "common.dropHere": "놓으면 열려요",
    "common.wrongType": "영상이나 사진 파일을 놓아 주세요.",
    "common.pickVideo": "📁 영상 선택",
    "common.more": "옵션 더 보기",

    "sz.title": "내 자막, 버튼에 가려질까?",
    "sz.desc": "릴스·쇼츠·틱톡의 좋아요 버튼과 캡션이 영상 어디를 가리는지 올리기 전에 미리 확인하세요.",
    "sz.step1": "영상이나 사진 선택",
    "sz.step2": "올릴 앱 고르기",
    "sz.step3": "색칠된 곳에 글자가 없게 하기",
    "sz.layers": "어느 앱으로 볼까요?",
    "sz.reels": "인스타그램 릴스",
    "sz.story": "인스타그램 스토리",
    "sz.shorts": "유튜브 쇼츠",
    "sz.tiktok": "틱톡",
    "sz.grid": "프로필 화면: 인스타·틱톡 (위아래 잘림)",
    "sz.opacity": "가림 영역 진하기",
    "sz.hint": "가림 영역은 휴대폰과 앱 버전에 따라 조금씩 달라요.",
    "sz.empty": "여기에 영상이 보여요",
    "zone.top": "상단 메뉴",
    "zone.caption": "캡션·계정 이름",
    "zone.buttons": "좋아요·댓글·공유",
    "zone.gridcut": "프로필 화면에서 잘리는 부분",
    "zone.reply": "메시지 입력창",

    "ex.title": "영상 속 장면을 고화질 사진으로",
    "ex.desc": "마지막 장면이나 원하는 장면을 원본 화질 그대로 저장하세요. 썸네일·커버 만들 때 좋아요.",
    "ex.step1": "영상 선택",
    "ex.step2": "저장 버튼 누르기",
    "ex.step3": "다운로드 폴더 확인",
    "ex.last": "마지막 장면 저장",
    "ex.lastSub": "영상이 끝나는 순간의 화면",
    "ex.current": "멈춘 장면 저장",
    "ex.currentSub": "원하는 곳에서 영상을 멈추고 누르세요",
    "ex.make": "영상 전체를 사진 한 장으로 보기",
    "ex.makeSub": "처음부터 끝까지 장면을 나란히 모아 줘요",
    "ex.sheet": "어떤 장면을 뽑을까요?",
    "ex.modeCount": "장면 개수로",
    "ex.modeInterval": "몇 초마다",
    "ex.count": "몇 장",
    "ex.interval": "몇 초마다",
    "ex.willExtract": "{n}장이 저장돼요",
    "ex.capped": "{n}장이 저장돼요 (최대 {max}장 · 긴 영상은 초를 늘려 주세요)",
    "ex.zip": "장면을 한 장씩 따로 저장",
    "ex.zipSub": "ZIP 파일 하나로 받아요",
    "ex.empty": "여기에 영상이 보여요",
    "ex.progress": "저장 중 {i} / {n}…",
    "ex.working": "처리 중…",
    "ex.wrongType": "영상 파일을 놓아 주세요.",
    "ex.done": "✅ 저장 완료! 다운로드 폴더를 확인하세요.",
    "ex.error": "이 브라우저에서 열 수 없는 영상이에요. MP4 파일로 시도해 보세요.",

    "mo.title": "숫자·그래프 애니메이션 만들기",
    "mo.desc": "숫자가 올라가는 장면, A vs B 막대 그래프, 타임라인을 쇼츠·릴스용으로 바로 만드세요. 입력하고, 재생하고, 화면 녹화하면 끝.",
    "mo.step1": "스타일 고르기",
    "mo.step2": "글자와 숫자 입력",
    "mo.step3": "전체 화면으로 재생하고 화면 녹화",
    "mo.counter": "🔢 숫자 올라가기",
    "mo.bars": "📊 A vs B 비교",
    "mo.timeline": "🗓️ 타임라인",
    "mo.label": "제목",
    "mo.from": "시작 숫자",
    "mo.to": "최종 숫자 (예: 125만, 3억, 1,500)",
    "mo.examples": "예시로 채우기",
    "mo.prefix": "숫자 앞 (예: ₩, $)",
    "mo.suffix": "숫자 뒤 (예: +, %, 명)",
    "mo.itemA": "왼쪽 이름",
    "mo.itemB": "오른쪽 이름",
    "mo.value": "숫자",
    "mo.items": "한 줄에 하나씩: 날짜 | 내용",
    "mo.bg": "배경색",
    "mo.text": "글자색",
    "mo.accent": "강조색",
    "mo.duration": "길이(초)",
    "mo.replay": "↻ 미리보기 다시 재생",
    "mo.full": "▶ 전체 화면으로 재생",
    "mo.fullSub": "화면 녹화를 먼저 켜세요. Esc로 나가요.",
    "mo.download": "웹 파일(HTML)로 저장",
    "mo.downloadSub": "나중에 열어서 다시 재생할 수 있어요 (인터넷 없이도)",

    "ad.label": "광고",
    "aff.title": "추천 AI 툴",
    "footer.about": "소개",
    "footer.privacy": "개인정보처리방침",
    "footer.contact": "문의",
    "footer.note": "숏폼 크리에이터를 위한 무료 도구. 일부 링크는 제휴 링크예요."
  }
};

let currentLang = "en";

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
}

// t() with {placeholders}: tf("ex.progress", { i: 1, n: 10 })
function tf(key, vars) {
  return t(key).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
}

function applyLang(lang) {
  currentLang = I18N[lang] ? lang : "en";
  document.documentElement.lang = currentLang;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === currentLang));
  document.querySelectorAll("[data-drop]").forEach(el => { el.dataset.dropLabel = "📥 " + t("common.dropHere"); });
  try { localStorage.setItem("sk_lang", currentLang); } catch (e) {}
  document.dispatchEvent(new CustomEvent("langchange"));
}

function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q) return q;
  try {
    const saved = localStorage.getItem("sk_lang");
    if (saved) return saved;
  } catch (e) {}
  // Korean browsers start in Korean; everyone else in English (global default)
  const langs = navigator.languages || [navigator.language || ""];
  return langs.some(l => /^ko\b/i.test(l)) ? "ko" : "en";
}
