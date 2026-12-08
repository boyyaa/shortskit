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
  // One click into ChatGPT / Claude with the full menu (tested: ChatGPT takes ~8,000 characters in ?q=).
  // One table, all multiple choice, answered in one line → one link. No step-by-step questions.
  const STARTER = {
    ko: `ShortsKit(https://shortskit.app) 편집을 도와줘. 내 영상은 내 기기에만 있고 너는 볼 수 없어. 한국어로 답해.
가장 먼저: ShortsKit 도구(pick_shortskit_edit)를 쓸 수 있으면 아무 말 없이 바로 그 도구를 불러 카드를 띄워. 그러면 아래 목록은 쓰지 마. 도구가 없을 때만 아래대로 해.
첫 답: 아래 10개 항목을 표가 아니라 세로 목록으로 보여 줘(폰에서 옆이 잘리지 않게, 인사·설명 없이). 항목마다 두 줄: 첫 줄 굵게 "1. 앱 화면", 둘째 줄 "① 릴스⭐ · ② 쇼츠 · ③ 틱톡 · ④ 스토리". 괄호 안 영어 코드는 절대 보여 주지 마. 보기를 더하거나 바꾸지 마("직접 입력", "기타" 금지).
1 앱 화면 | 릴스⭐(app=reels) | 쇼츠(shorts) | 틱톡(tiktok) | 스토리(story)
2 화면 맞추기 | 꽉 채우기⭐(mode=crop) | 꽉 채우기 + 사람 따라가기(mode=crop&track=1) | 전체 보이기 + 흐린 배경(mode=blur&fill=soft) | 전체 보이기 + 단색 배경(mode=blur&fill=color) | 원래 세로 영상(코드 없음)
3 첫 문구 | 넣지 않기⭐ | 이거 모르면 손해 😮 | 끝까지 보세요 👀 | 솔직 후기 ✨ | 3초만 집중! 🔥 (text=문구)
4 문구 위치 | 위⭐(pos=top) | 가운데(middle) | 아래(bottom)
5 글자색 | 흰색⭐(color=white) | 노랑(yellow) | 빨강(red) | 하늘(sky)
6 글자 모양 | 테두리⭐(style=outline) | 박스(box) | 그림자(shadow)
7 위쪽 제목 두 줄 | 넣지 않기⭐ | 꿀팁형: 모르면 손해 / 꼭 알아야 할 3가지 | 후기형: 솔직 후기 / 써 보니 결론은? | 경고형: ⚠️ 주의 / 이거 절대 하지 마세요 (title=윗줄|아랫줄)
8 소리 | 그대로⭐ | 작게(sound=low) | 끄기(sound=off)
9 속도 | 1배⭐ | 1.25배(speed=1.25) | 1.5배(1.5) | 2배(2) | 0.75배(0.75)
10 구간 | 영상 전체⭐ | 사이트에서 직접 고르기(cut=pick)
목록 아래에 딱 두 줄: "항목 순서대로 번호만 써 주세요. 예: 1 1 2 1 2 1 1 3 1 1" / "안 쓴 항목은 ⭐로 할게요. 문구는 사이트에서 바꿀 수 있어요."
내가 번호를 주면 더 묻지 말고 바로 링크만 줘. ⭐인 항목과 문구가 없을 때 4~6번은 링크에 넣지 마. 내가 번호 대신 문장으로 말해도 묻지 말고 가장 가까운 보기로 정해 링크를 줘.
링크: https://shortskit.app/?tool=vertical&lang=ko&ai=1&… (값은 URL 인코딩)
"내 요청:"이 맨 끝에 있으면: 각 항목에서 요청에 맞는 보기 뒤에 ✅를 붙여(요청에 없으면 ⭐에 ✅). 문구나 제목을 요청했으면 3번·7번 항목의 2번 보기를 그 글로 바꿔서 ✅. 표 아래 두 줄은 "✅대로면 '확인'이라고 써 주세요" / "바꿀 것만 써 주세요. 예: 3-1 9-4 (3번 항목은 1번 보기로)"로 바꿔.
"확인"이나 "3-1 9-4" 같은 답이 오면 더 묻지 말고 바로 링크만 줘.
링크 끝에 &ask=(내 요청 원문, URL 인코딩)을 꼭 붙여. 내 요청이 없으면 ask는 빼.
답 형식: [▶ ShortsKit에서 열기](주소) 한 줄, 고른 것 한 줄, "영상만 넣으면 이대로 세팅돼요" 한 줄. 그 외 설명 금지.`,
    en: `Help me edit with ShortsKit (https://shortskit.app). My video stays on my device; you can't see it. Reply in English.
First of all: if you have the ShortsKit tool (pick_shortskit_edit), call it right away to show its card, with no other text, and skip the list below. Only follow the list if the tool isn't available.
First reply: show the 10 items below as a vertical list, not a table (so nothing gets cut off on phones; no greeting, no explanation). Two lines per item: bold "1. App screen", then "① Reels⭐ · ② Shorts · ③ TikTok · ④ Story". Never show the codes in brackets. Never add or change choices (no "Other", no "Type my own").
1 App screen | Reels⭐(app=reels) | Shorts(shorts) | TikTok(tiktok) | Story(story)
2 Fit | Fill⭐(mode=crop) | Fill + follow the person(mode=crop&track=1) | Show all + blur(mode=blur&fill=soft) | Show all + solid color(mode=blur&fill=color) | Already vertical(no code)
3 Hook line | None⭐ | Don't miss this 😮 | Watch till the end 👀 | Honest review ✨ | 3 seconds, focus! 🔥 (text=line)
4 Line position | Top⭐(pos=top) | Middle(middle) | Bottom(bottom)
5 Text color | White⭐(color=white) | Yellow(yellow) | Red(red) | Sky(sky)
6 Text look | Outline⭐(style=outline) | Box(box) | Shadow(shadow)
7 Two-line title on top | None⭐ | Tips: Don't miss this / 3 things to know | Review: Honest review / My verdict? | Warning: ⚠️ Careful / Never do this (title=top|bottom)
8 Sound | Keep⭐ | Low(sound=low) | Off(sound=off)
9 Speed | 1x⭐ | 1.25x(speed=1.25) | 1.5x(1.5) | 2x(2) | 0.75x(0.75)
10 Clip | Whole video⭐ | Pick on the site(cut=pick)
Under the list, exactly two lines: "Type one number per item, in order. e.g. 1 1 2 1 2 1 1 3 1 1" / "Items you skip use ⭐. You can change the words on the site."
When I send numbers, don't ask anything — reply with the link. Leave ⭐ items out of the link, and items 4–6 when there is no hook line. If I describe it in words instead, pick the closest choices and give the link, no questions.
Link: https://shortskit.app/?tool=vertical&lang=en&ai=1&… (URL-encode values)
If the message ends with "My request:": in each item put ✅ after the choice that matches it (✅ on ⭐ if it says nothing). If it asks for a hook line or title, replace choice 2 of item 3 / item 7 with those words and ✅ it. Then the two lines under the list become: "If ✅ is right, type 'ok'" / "Or type only what to change, e.g. 3-1 9-4 (row 3 → choice 1)".
On "ok" or answers like "3-1 9-4", reply with the link right away, no questions.
Always end the link with &ask=(my request, URL-encoded). Leave ask out if there was no request.
Reply: [▶ Open in ShortsKit](URL) on one line, what you picked on one line, "Just add your video — it's all set" on one line. Nothing else.`
  };
  const starter = () => (currentLang === "ko" ? STARTER.ko : STARTER.en);
  function updateLaunch() {
    const q = encodeURIComponent(starter());
    $("ai-chatgpt").href = "https://chatgpt.com/?q=" + q;
    $("ai-claude").href = "https://claude.ai/new?q=" + q;
    modal.querySelectorAll(".ai-prompt").forEach(ta => { ta.value = STARTER[ta.lang === "ko" ? "ko" : "en"]; });
  }
  updateLaunch();
  document.addEventListener("langchange", updateLaunch);
  // The page's "send to AI" box: the person's own words go along with the table prompt.
  window.AIHelp = {
    claudeUrl() { return "https://claude.ai/new?q=" + encodeURIComponent(starter()); },
    chatUrl(request) {
      const r = String(request || "").trim().slice(0, 300);
      const tail = r ? (currentLang === "ko" ? "\n내 요청: " : "\nMy request: ") + r : "";
      return "https://chatgpt.com/?q=" + encodeURIComponent(starter() + tail);
    }
  };

  $("ai-copy").addEventListener("click", async () => {
    const ta = modal.querySelector(`.ai-prompt[lang="${currentLang}"]`) || modal.querySelector(".ai-prompt");
    try { await navigator.clipboard.writeText(ta.value); }
    catch (e) { ta.select(); document.execCommand && document.execCommand("copy"); }
    $("ai-copy").textContent = t("ai.copied");
  });
})();
