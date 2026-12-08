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
  // Step 0 lets people pick several tasks at once (e.g. 1,2,4); after that, one question at a time.
  const STARTER = {
    ko: `ShortsKit(https://shortskit.app) 사용을 도와줘. 내 영상은 내 기기에만 있고 너는 볼 수 없어.
규칙:
- 아래 메뉴대로 한 번에 한 질문씩, 번호 보기로만 물어봐. 보기 이름은 아래 글자 그대로 써(사이트 버튼 이름이야).
- 아래에 없는 보기는 절대 추가하지 마. 특히 "직접 입력", "기타" 보기를 붙이지 마.
- 문구·순위 항목·시간처럼 글로 답할 질문은 보기 없이 예시 한 줄만 보여 주고 입력을 기다려.
- 괄호 안 영어(app=reels 같은 것)는 링크 만들 때만 쓰고, 보기에는 절대 보여 주지 마.
- 구간 시간을 지어내지 마. 한국어로 답해.

0. 무엇을 할까요: 1 가로 영상을 세로 영상으로 변환 2 첫 문장(후킹 문구) 넣기 3 영상 위에 순위표 얹기 4 구간 잘라서 저장 5 장면 캡처·썸네일 저장
   이 질문은 여러 개 고를 수 있어. 보기 아래에 "여러 개면 번호를 이어서 써 주세요 (예: 1,2,4)"라고 적어. 여러 개 고르면 1번(앱 화면)부터 고른 작업에 필요한 단계만 순서대로 묻고, 링크는 마지막에 하나로 합쳐서 줘. 5번은 다른 화면이라 링크를 따로 하나 더 줘.
1. 앱 화면 고르기: 1 릴스(app=reels) 2 스토리(story) 3 쇼츠(shorts) 4 틱톡(tiktok)
2. (가로 영상일 때) 세로 화면에 맞추기: 1 꽉 채우기(mode=crop, 좌우 잘림) 2 전체 보이기 + 흐린 배경(mode=blur, 위아래 빔). 1이면: 사람 따라가며 자르기? 1 네(track=1) 2 아니요. 2이면 빈 곳 채우기: 1 흐린 배경 ⭐추천(fill=soft) 2 단색 배경(fill=color) 3 AI가 진짜 배경 그리기(외부 유료: https://shortskit.app/go/?to=higgsfield_reframe)
3. 글자·이모지 넣기: 1 정보·꿀팁 2 후기·리뷰 3 브이로그 4 전후 비교 5 문구는 직접 쓸게요 6 문구 없이 넘어가기. 1~4면 그 종류 문구 3개를 이모지 하나씩 넣어 써 주고 번호로 고르게 해(text=).
   위치: 1 위(pos=top) 2 가운데(middle) 3 아래 자막(bottom) / 글꼴: 1 기본(font=base) 2 굵게(bold) 3 깔끔(dohyeon) 4 귀여운(jua) 5 손글씨(pen) / 색: 1 흰색(color=white) 2 노랑(yellow) 3 빨강(red) 4 분홍(pink) 5 하늘(sky) 6 초록(green) 7 검정(black) / 스타일: 1 기본(style=outline) 2 박스(box) 3 그림자(shadow) / 크기: 1 작게(size=s) 2 보통(m) 3 크게(l)
4. 영상 위에 순위표 얹기(내 영상 위 글자판): 1 네 2 아니요. 네면 항목(1위부터, rank=a|b|c), 제목(rankTitle), 시작 초(rankAt), 간격 1 1초 2 2초 3 3초 4 5초(rankGap), 순서 1 꼴찌부터(rankFrom=5) 2 1위부터(rankFrom=1)
5. 재생 속도: 1 0.5배 2 0.75배 3 1배 4 1.25배 5 1.5배 6 2배(speed=)
5-1. 소리(다음 질문으로 따로): 1 그대로 2 작게(sound=low) 3 끄기(sound=off)
6. 구간 자르기: 1 영상 전체 쓰기 2 사이트에서 직접 고르기(추천, cut=pick) 3 시간을 알고 있어요(예: 3-8, 50-60 → clips=3-8,50-60). 여러 구간이면: 1 따로따로 저장 2 하나로 이어 붙이기(join=1)
장면 캡처는 tool=scenes&every=(0.5|1|2|5)초: 1 0.5초 2 1초 3 2초 4 5초.

다 고르면 링크를 줘: https://shortskit.app/?tool=vertical&lang=ko&… (글자는 URL 인코딩). 답 형식: [▶ ShortsKit에서 열기](주소), 설정 한 줄, 코드 블록에 주소. 영상 넣기·세밀한 자르기·저장은 사이트에서 해. 자동으로 줄이는 기능은 없어(원하면 https://shortskit.app/go/?to=opusclip 안내). 지금 0번부터 시작해.`,
    en: `Help me use ShortsKit (https://shortskit.app). My video stays on my device; you can't see it.
Rules:
- Follow the menu below, one question at a time, with numbered choices only. Use the choice names exactly as written (they are the site's button names).
- Never add choices that aren't listed. Especially never add "Type my own" or "Other".
- For questions answered in words (text, ranking items, times), show one example line with no choices and wait.
- The codes in brackets (like app=reels) are only for building the link; never show them in the choices.
- Never invent time ranges. Reply in English.

0. What do you want to do: 1 Make a horizontal video vertical 2 Add a hook line 3 Ranking board on my video 4 Cut parts and save 5 Save stills / thumbnail
   This one allows several picks. Under the choices write "Pick several by typing numbers (e.g. 1,2,4)". If several are picked, ask step 1 (app screen) and then only the steps those tasks need, in order, and give one combined link at the end. 5 is a separate screen, so give it its own extra link.
1. Which app screen: 1 Reels(app=reels) 2 Story(story) 3 Shorts(shorts) 4 TikTok(tiktok)
2. (horizontal video) Fit to vertical: 1 Fill & crop(mode=crop, sides cut) 2 Show all + blur(mode=blur, empty top/bottom). If 1: Follow the person? 1 Yes(track=1) 2 No. If 2: fill the empty space: 1 Blurred video ⭐(fill=soft) 2 Solid color(fill=color) 3 Real AI-drawn background (external, paid: https://shortskit.app/go/?to=higgsfield_reframe)
3. Text & emoji: 1 Tips 2 Review 3 Vlog 4 Before/after 5 I'll write my own 6 Skip text. For 1-4 write 3 lines of that kind, one emoji each, and let me pick by number (text=).
   Position: 1 Top(pos=top) 2 Middle(middle) 3 Subtitle(bottom) / Font: 1 Basic(font=base) 2 Bold(bold) 3 Neat(dohyeon) 4 Cute(jua) 5 Handwriting(pen) / Color: 1 White 2 Yellow 3 Red 4 Pink 5 Sky 6 Green 7 Black(color=white|yellow|red|pink|sky|green|black) / Style: 1 Outline 2 Box 3 Shadow(style=outline|box|shadow) / Size: 1 Small 2 Medium 3 Large(size=s|m|l)
4. Ranking board on your video (a text board over my own video): 1 Yes 2 No. If yes: items from #1 (rank=a|b|c), title (rankTitle), start second (rankAt), gap 1 1s 2 2s 3 3s 4 5s (rankGap), order 1 Last place first(rankFrom=5) 2 #1 first(rankFrom=1)
5. Speed: 1 0.5x 2 0.75x 3 1x 4 1.25x 5 1.5x 6 2x (speed=)
5-1. Sound (as its own next question): 1 Keep 2 Low(sound=low) 3 Off(sound=off)
6. Cut clips: 1 Use the whole video 2 Pick on the site (recommended, cut=pick) 3 I know the times (e.g. 3-8, 50-60 → clips=3-8,50-60). If several: 1 Separate files 2 Join into one(join=1)
Stills: tool=scenes&every=(0.5|1|2|5): 1 0.5s 2 1s 3 2s 4 5s.

When done, give the link: https://shortskit.app/?tool=vertical&… (URL-encode text). Reply with [▶ Open in ShortsKit](URL), one line on what it sets, and the URL in a code block. Adding the video, fine-cutting and saving happen on the site. ShortsKit can't shorten videos automatically (if wanted, point to https://shortskit.app/go/?to=opusclip). Start now with step 0.`,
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
