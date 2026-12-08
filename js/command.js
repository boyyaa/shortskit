// "One sentence = edited": turn a short Korean/English request into ShortsKit settings, on the device.
// Returns { p: preset params (same keys as link presets), sound, title: [top, bottom], labels: [...], leftover }.
// dur = video length in seconds (0 if no video yet) — needed for "last 10 s".
const Command = (() => {
  const num = "(\\d+(?:\\.\\d+)?)";
  const COLORS = [
    [/노란|노랑|노랗|yellow/i, "yellow", "노랑"], [/빨간|빨강|빨갛|red/i, "red", "빨강"], [/분홍|핑크|pink/i, "pink", "분홍"],
    [/하늘|파란|파랑|파랗|blue|sky/i, "sky", "하늘"], [/초록|녹색|green/i, "green", "초록"], [/검정|검은|까만|까맣|black/i, "black", "검정"],
    [/흰|하얀|하얗|white/i, "white", "흰색"]
  ];
  const APPS = [[/릴스|reels?/i, "reels", "릴스"], [/스토리|story/i, "story", "스토리"], [/쇼츠|숏츠|shorts?/i, "shorts", "쇼츠"], [/틱톡|tiktok/i, "tiktok", "틱톡"]];

  function parse(input, dur) {
    let s = " " + String(input || "").replace(/\s+/g, " ") + " ";
    const p = {}, labels = [], out = { p, labels, sound: null, title: null, leftover: "" };
    const take = re => { const m = s.match(re); if (m) s = s.replace(m[0], " "); return m; };

    // title: 제목: A / B   (or 제목 "A" "B")
    let m = take(/제목\s*[:：]?\s*["“'‘「]?([^"”'’」\/|]+?)["”'’」]?\s*(?:\/|\||그리고)\s*["“'‘「]?([^"”'’」]+?)["”'’」]?(?=\s*(?:$|,|\s(?:릴스|쇼츠|틱톡|스토리)\s))/);
    if (!m) m = take(/제목\s*[:：]?\s*["“'‘「]([^"”'’」]+)["”'’」](?:\s*["“'‘「]([^"”'’」]+)["”'’」])?/);
    if (m) { out.title = [m[1].trim(), (m[2] || "").trim()]; labels.push("✨ " + out.title.filter(Boolean).join(" / ")); }

    // caption in quotes
    m = take(/["“'‘「]([^"”'’」]{1,80})["”'’」]/);
    if (m) {
      p.text = m[1].trim();
      const lab = labels.push(`✏️ “${p.text}”`) - 1;
      // look for its look anywhere in the sentence
      if (/위|상단|top/i.test(s)) p.pos = "top"; else if (/가운데|중앙|middle|center/i.test(s)) p.pos = "middle"; else if (/아래|하단|bottom/i.test(s)) p.pos = "bottom";
      for (const [re, c] of COLORS) if (re.test(s)) { p.color = c; s = s.replace(new RegExp(re.source + "[가-힣]*", "i"), " "); break; }
      if (/박스|box/i.test(s)) { p.style = "box"; s = s.replace(/박스|box/i, " "); } else if (/그림자|shadow/i.test(s)) { p.style = "shadow"; s = s.replace(/그림자|shadow/i, " "); }
      if (/크게|큰|large/i.test(s)) p.size = "l"; else if (/작게|작은|small/i.test(s) && !/소리\s*작게/.test(s)) p.size = "s";
      if (/귀여운|cute/i.test(s)) p.font = "jua"; else if (/손글씨/i.test(s)) p.font = "pen"; else if (/굵게|굵은|bold/i.test(s)) p.font = "bold";
      const POS = { top: "위", middle: "가운데", bottom: "아래" }, COL = Object.fromEntries(COLORS.map(c => [c[1], c[2]]));
      labels[lab] += [p.pos && POS[p.pos], p.color && COL[p.color], p.style === "box" && "박스", p.size === "l" && "크게"].filter(Boolean).map(x => " · " + x).join("");
      s = s.replace(/위에|위|상단|가운데|중앙|아래|하단|크게|큰|귀여운|손글씨|굵게|굵은|글씨로|글씨|글자로|글자|색으로|색|로\b/g, " ");
    }

    // app
    for (const [re, a, ko] of APPS) if (take(re)) { p.app = a; labels.push("📱 " + ko); break; }

    // fit
    if (take(/전체\s*(?:가|를)?\s*(?:다\s*)?보이(?:게|기)?|전체\s*보기|잘리지\s*않게|흐린\s*배경/)) { p.mode = "blur"; labels.push("📐 전체 보이기"); }
    else if (take(/꽉\s*(?:채워|채우기|차게)?|세로로\s*채워/)) { p.mode = "crop"; labels.push("📐 꽉 채우기"); }
    if (take(/사람\s*(?:을\s*)?따라(?:가게|가기|가며)?/)) { p.track = "1"; p.mode = p.mode || "crop"; labels.push("🎯 사람 따라가기"); }

    // sound
    if (take(/소리\s*(?:를\s*)?(?:끄(?:고|기|게)?|꺼(?:줘)?|없애|빼)|무음|음소거|mute/i)) { out.sound = 0; labels.push("🔇 소리 끔"); }
    else if (take(/소리\s*(?:를\s*)?(?:작게|줄여|줄이)/)) { out.sound = 0.3; labels.push("🔉 소리 작게"); }

    // speed
    m = take(new RegExp(num + "\\s*(?:배\\s*속?|x\\b)", "i"));
    if (m && [0.5, 0.75, 1, 1.25, 1.5, 2].includes(+m[1])) { p.speed = String(+m[1]); labels.push(`⏩ ${+m[1]}배속`); }
    else if (take(/느리게|슬로우|slow/i)) { p.speed = "0.75"; labels.push("⏩ 0.75배속"); }
    else if (take(/빠르게|fast/i)) { p.speed = "1.5"; labels.push("⏩ 1.5배속"); }

    // time ranges
    const clips = [];
    const range = new RegExp(num + "\\s*초?\\s*(?:~|-|–|부터|에서)\\s*" + num + "\\s*초?(?:\\s*까지)?", "g");
    s = s.replace(/(\d+):(\d{2})\s*(?:~|-|–|부터)\s*(\d+):(\d{2})/g, (all, a, b, c, d) => { const x = +a * 60 + +b, y = +c * 60 + +d; if (y > x) clips.push([x, y]); return " "; });
    s = s.replace(range, (all, a, b) => { if (+b > +a) clips.push([+a, +b]); return " "; });
    // m:ss style "1:05~1:20"
    const drop = "\\s*(?:은|는|을|를)?\\s*(잘라\\s*내|잘라|빼|없애|지워|삭제|날려)";
    m = take(new RegExp("(?:앞|처음|첫)\\s*" + num + "\\s*초(?:" + drop + ")?"));
    if (m) { if (m[2]) { if (dur) clips.push([+m[1], dur]); } else clips.push([0, +m[1]]); }
    m = take(new RegExp("(?:마지막|끝|뒤)\\s*" + num + "\\s*초(?:" + drop + ")?"));
    if (m && dur) { if (m[2]) clips.push([0, Math.max(0.5, dur - +m[1])]); else clips.push([Math.max(0, dur - +m[1]), dur]); }
    m = take(new RegExp(num + "\\s*초\\s*부터"));
    if (m && dur) clips.push([+m[1], dur]);
    m = take(new RegExp(num + "\\s*초\\s*까지"));
    if (m) clips.push([0, +m[1]]);
    const joinWord = take(/이어\s*(?:서|붙여|붙이기|붙이고)?|합쳐(?:서)?|하나로|join/i);
    if (clips.length) {
      clips.sort((a, b) => a[0] - b[0]);
      p.clips = clips.slice(0, 3).map(([a, b]) => `${a}-${b}`).join(",");
      if (clips.length > 1) p.join = "1"; // several parts → one video (the usual wish)
      labels.push("✂️ " + clips.slice(0, 3).map(([a, b]) => `${a}~${b}초`).join(", "));
    }
    // "세로로/변환" alone = make it vertical with the default fill
    if (!p.mode && /세로|vertical/i.test(s)) { p.mode = "crop"; labels.push("📐 세로로 꽉 채우기"); }
    s = s.replace(/세로\s*(?:영상)?\s*(?:으로|로)?|vertical|변환(?:해줘|해|하고)?/gi, " ");

    // whatever is left that isn't filler
    out.leftover = s.replace(/채우고|채워|게 |영상|동영상|이거|이걸|이 |그리고|하고|해줘|해 줘|해주세요|줘|좀|만|만큼|으로|로 |를|을|은|는|이|가|에|요|해|하게|하기|넣어|넣기|붙여|자르기|잘라|만들어|초|,|\.|!|~/g, " ").replace(/\s+/g, " ").trim();
    return out;
  }
  return { parse };
})();
