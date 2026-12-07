// Simple dictionary-based i18n. Add more languages by adding a key to I18N.
const I18N = {
  en: {
    "tab.safezone": "Safe Zone",
    "tab.extractor": "Frame & Sheet",
    "tab.motion": "Motion Builder",
    "privacy": "🔒 100% in your browser. Files are never uploaded.",
    "common.pick": "Choose a video or image",
    "common.pickVideo": "Choose a video",
    "common.empty": "No file selected",
    "sz.title": "Safe Zone Checker",
    "sz.desc": "Preview your 9:16 video or image under Reels, Shorts and TikTok UI overlays.",
    "sz.layers": "Overlays",
    "sz.reels": "Instagram Reels UI",
    "sz.grid": "Reels 4:5 profile grid crop",
    "sz.shorts": "YouTube Shorts UI",
    "sz.tiktok": "TikTok UI",
    "sz.opacity": "Overlay opacity",
    "sz.hint": "Zones are approximate and vary by device and app version. Keep key text and faces inside the clear center area.",
    "zone.top": "Top bar",
    "zone.caption": "Caption / username",
    "zone.buttons": "Buttons",
    "zone.gridcut": "Hidden in 4:5 grid",
    "ex.title": "Last Frame & Sheet Extractor",
    "ex.desc": "Save the last frame (or any moment) as a full-resolution PNG, or build a 4–8 frame review sheet.",
    "ex.last": "Save last frame (PNG)",
    "ex.current": "Save frame at current time",
    "ex.sheet": "Review sheet",
    "ex.count": "Frames",
    "ex.make": "Make & download sheet",
    "ex.working": "Working…",
    "ex.done": "Done! Check your downloads.",
    "ex.error": "This video format can't be decoded by your browser. Try MP4 (H.264).",
    "mo.title": "0-Cost Motion Graphic Builder",
    "mo.desc": "Pick a template, type your text, and play it full-screen at 9:16 for screen recording — or download it as an HTML file.",
    "mo.counter": "Count-up",
    "mo.bars": "Bar compare",
    "mo.timeline": "Timeline",
    "mo.label": "Title",
    "mo.from": "From",
    "mo.to": "To",
    "mo.prefix": "Prefix",
    "mo.suffix": "Suffix",
    "mo.itemA": "Item A",
    "mo.itemB": "Item B",
    "mo.value": "Value",
    "mo.items": "Items (one per line: date | text)",
    "mo.bg": "Background",
    "mo.text": "Text",
    "mo.accent": "Accent",
    "mo.duration": "Duration (s)",
    "mo.replay": "Replay preview",
    "mo.full": "Play full-screen",
    "mo.download": "Download HTML",
    "mo.hint": "Tip: start your screen recorder, click “Play full-screen”, then click the screen to replay. Press Esc to exit.",
    "ad.label": "Advertisement",
    "aff.title": "Recommended AI tools",
    "footer.note": "Free tools for short-form creators. Some links are affiliate links."
  },
  ko: {
    "tab.safezone": "세이프존",
    "tab.extractor": "프레임·시트",
    "tab.motion": "모션 빌더",
    "privacy": "🔒 모든 작업은 브라우저 안에서만 처리돼요. 파일은 업로드되지 않아요.",
    "common.pick": "영상 또는 이미지 선택",
    "common.pickVideo": "영상 선택",
    "common.empty": "선택된 파일이 없어요",
    "sz.title": "세이프존 체커",
    "sz.desc": "9:16 영상·이미지를 릴스, 쇼츠, 틱톡 UI 오버레이와 겹쳐서 미리 확인하세요.",
    "sz.layers": "오버레이",
    "sz.reels": "인스타그램 릴스 UI",
    "sz.grid": "릴스 4:5 프로필 그리드 크롭",
    "sz.shorts": "유튜브 쇼츠 UI",
    "sz.tiktok": "틱톡 UI",
    "sz.opacity": "오버레이 투명도",
    "sz.hint": "가림 영역은 기기와 앱 버전에 따라 달라지는 대략적인 범위예요. 핵심 자막과 얼굴은 가운데 빈 영역 안에 두세요.",
    "zone.top": "상단 바",
    "zone.caption": "캡션 / 사용자명",
    "zone.buttons": "버튼",
    "zone.gridcut": "4:5 그리드에서 잘림",
    "ex.title": "마지막 프레임 & 검수 시트 추출기",
    "ex.desc": "마지막 프레임(또는 원하는 시점)을 원본 해상도 PNG로 저장하거나 4~8컷 검수 시트를 만드세요.",
    "ex.last": "마지막 프레임 저장 (PNG)",
    "ex.current": "현재 시점 프레임 저장",
    "ex.sheet": "검수 시트",
    "ex.count": "컷 수",
    "ex.make": "시트 만들고 다운로드",
    "ex.working": "처리 중…",
    "ex.done": "완료! 다운로드 폴더를 확인하세요.",
    "ex.error": "브라우저가 이 영상 형식을 읽을 수 없어요. MP4(H.264)로 시도해 보세요.",
    "mo.title": "0원 모션그래픽 빌더",
    "mo.desc": "템플릿을 고르고 텍스트를 입력하면 9:16 풀스크린으로 재생돼요. 화면 녹화하거나 HTML 파일로 받으세요.",
    "mo.counter": "숫자 카운트업",
    "mo.bars": "막대 비교",
    "mo.timeline": "타임라인",
    "mo.label": "제목",
    "mo.from": "시작 값",
    "mo.to": "끝 값",
    "mo.prefix": "앞 기호",
    "mo.suffix": "뒤 기호",
    "mo.itemA": "항목 A",
    "mo.itemB": "항목 B",
    "mo.value": "값",
    "mo.items": "항목 (한 줄에 하나: 날짜 | 내용)",
    "mo.bg": "배경",
    "mo.text": "글자",
    "mo.accent": "강조",
    "mo.duration": "길이 (초)",
    "mo.replay": "미리보기 다시 재생",
    "mo.full": "풀스크린 재생",
    "mo.download": "HTML 다운로드",
    "mo.hint": "팁: 화면 녹화를 켜고 '풀스크린 재생'을 누르세요. 화면을 클릭하면 다시 재생되고 Esc로 나갈 수 있어요.",
    "ad.label": "광고",
    "aff.title": "추천 AI 툴",
    "footer.note": "숏폼 크리에이터를 위한 무료 도구. 일부 링크는 제휴 링크예요."
  }
};

let currentLang = "en";

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.en[key] || key;
}

function applyLang(lang) {
  currentLang = I18N[lang] ? lang : "en";
  document.documentElement.lang = currentLang;
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === currentLang));
  try { localStorage.setItem("sk_lang", currentLang); } catch (e) {}
  document.dispatchEvent(new CustomEvent("langchange"));
}

function initialLang() {
  try {
    const saved = localStorage.getItem("sk_lang");
    if (saved) return saved;
  } catch (e) {}
  const q = new URLSearchParams(location.search).get("lang");
  if (q) return q;
  return "en"; // English by default for global traffic
}
