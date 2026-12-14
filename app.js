(() => {
  "use strict";

  const config = window.TIPS_CONFIG || {};
  const reduceMotion = window.MOTION ? window.MOTION.off : window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 示範資料：只有 config.js 沒填試算表網址時才會用到。
  const SAMPLE_CSV = `,Kai,Wayne,來賓
EP1,吃不下飯的時候，先喝一碗熱湯 #吃吃喝喝,,
EP2,,心情很亂就把房間收一個角落就好 #紓壓,
EP3,午睡只睡二十分鐘 #休息,買一把好剪刀，人生會順很多 #小物,
`;

  // #標籤 → 用「情境」說出來。沒列在這裡的標籤，會直接顯示標籤名稱。
  const MOOD_PHRASES = {
    "美食": "想吃點好的", "吃吃喝喝": "想吃點好的",
    "喝酒": "想喝一杯", "調酒": "想喝一杯",
    "紓壓": "想放鬆一下", "放鬆": "想放鬆一下",
    "心情": "心情卡卡的", "心情卡卡": "心情卡卡的",
    "動畫": "想找東西看", "追劇": "想找東西看", "電影": "想找東西看", "影片": "想找東西看", "youtube": "想找東西看",
    "音樂": "想找歌來聽",
    "小物": "想買點小東西", "好物": "想買點小東西",
    "旅行": "想出去走走", "旅遊": "想出去走走",
    "人際關係": "跟人處不太好",
    "工作讀書": "被工作讀書追著跑",
    "學習": "想學點新東西", "知識": "想學點新東西",
    "閱讀": "想找本書來看", "看書": "想找本書來看", "書": "想找本書來看", "漫畫": "想找本書來看",
    "遊戲": "想玩個遊戲",
    "運動": "想動一動", "跑步": "想動一動",
    "生活整理": "想把日子理一理", "生活日誌": "想把日子理一理",
    "朋友聚會": "想跟朋友熱鬧一下", "聚餐": "想跟朋友熱鬧一下",
    "心態": "想給自己打打氣", "打氣": "想給自己打打氣",
    "靈感": "想找點靈感", "創作": "想找點靈感",
    "咖啡": "想喝杯咖啡", "咖啡廳": "想喝杯咖啡",
    "展覽": "想去看個展", "看展": "想去看個展",
    "休息": "想好好休息", "睡覺": "想好好休息", "睡覺休息": "想好好休息",
  };
  // 情境 → 小貼紙圖示（index.html 裡的 symbol）
  const MOOD_ICONS = {
    "想吃點好的": "i-bowl", "想喝一杯": "i-glass", "想放鬆一下": "i-cloud", "心情卡卡的": "i-rain",
    "想找東西看": "i-tv", "想找歌來聽": "i-note", "想買點小東西": "i-bag", "想出去走走": "i-case",
    "想好好休息": "i-moon", "跟人處不太好": "i-people", "被工作讀書追著跑": "i-laptop", "想學點新東西": "i-bulb",
    "想找本書來看": "i-book", "想喝杯咖啡": "i-cup", "想去看個展": "i-frame",
    "想動一動": "i-shoe", "想把日子理一理": "i-check", "想跟朋友熱鬧一下": "i-ticket",
    "想給自己打打氣": "i-spark", "想找點靈感": "i-pencil", "想玩個遊戲": "i-game",
  };
  const ALL = "__all__";
  const LED = ["--led-red", "--led-yellow", "--led-green", "--led-blue", "--led-pink"];
  const TAG_RE = /[#＃]([^\s#＃,，。、!！?？:：;；]+)/g;
  const URL_RE = /(https?:\/\/[^\s，。、）)」]+)/g;

  const $ = (id) => document.getElementById(id);
  const els = {
    sip: $("sip"), again: $("sip-again"),
    slipIdle: $("slip-idle"), slipCount: $("slip-count"), slipTip: $("slip-tip"),
    slipText: $("slip-text"), slipMeta: $("slip-meta"),
    finderTitle: $("finder-title"), moods: $("moods"), people: $("people"), peopleWrap: $("people-wrap"),
    search: $("search"), tips: $("tips"),
    count: $("count"), empty: $("empty"), notice: $("notice"),
    rows: $("light-rows"), listen: $("listen-links"),
    lightsTitle: $("lights-title"), lightsLede: document.querySelector(".lights__lede"),
    peek: $("peek"), slipShare: $("slip-share"), moreTips: $("more-tips"),
  };
  let allEps = [];
  let epInfo = new Map();
  // 每一集的收聽頁，放在 episodes.js（從節目 RSS 產生）；只接受 https 網址
  const EP_LINKS = window.EPISODE_LINKS || {};
  const listenUrl = (t) => {
    const url = EP_LINKS[t.ep != null ? `EP${t.ep}` : t.epLabel] || "";
    return /^https:\/\//.test(url) ? url : "";
  };

  let tips = [];
  let mood = ALL;
  let person = ALL;
  let query = "";
  // 沒有篩選的時候，先只放最新幾則，按「再看」才多放
  const FIRST_PAGE = 12, NEXT_PAGE = 10, TOP_MOODS = 8;
  let limit = FIRST_PAGE;
  let moodsOpen = false;
  let lastSip = -1;

  // ---------- CSV ----------
  function parseCSV(text) {
    const rows = [];
    let row = [], field = "", inQuotes = false;
    text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
        } else field += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += ch;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ""));
  }

  const norm = (s) => s.replace(/\s/g, "").toLowerCase();
  function findCol(header, names) {
    return header.findIndex((h) => names.some((n) => norm(h) === n));
  }

  // 把一格文字拆成：顯示用的文字 + #標籤分類
  function splitTags(raw) {
    const cats = [];
    const text = raw.replace(TAG_RE, (_, tag) => { cats.push(tag); return ""; })
      .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    return { text, cats: [...new Set(cats)] };
  }

  function parseEp(raw) {
    const n = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
    return Number.isFinite(n) ? n : null;
  }

  function toTips(rows) {
    const header = (rows[0] || []).map((h) => h.trim());
    const textCol = findCol(header, ["tips內容", "tips", "內容"]);

    // 格式一：一列一則 tips（集數、集名、日期、tips內容、分類、收聽連結）
    if (textCol >= 0) {
      const col = {
        ep: findCol(header, ["集數", "ep"]),
        title: findCol(header, ["集名", "標題"]),
        date: findCol(header, ["日期"]),
        cat: findCol(header, ["分類", "類別"]),
        who: findCol(header, ["推薦人", "誰", "主持人"]),
        link: findCol(header, ["收聽連結", "連結"]),
      };
      const get = (r, i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
      return rows.slice(1).map((r) => {
        const { text, cats } = splitTags(get(r, textCol));
        const catCell = get(r, col.cat);
        const d = get(r, col.date) ? new Date(get(r, col.date).replace(/\//g, "-")) : null;
        return {
          ep: parseEp(get(r, col.ep)), epLabel: get(r, col.ep),
          title: get(r, col.title), who: get(r, col.who), link: get(r, col.link),
          year: d && !isNaN(d) ? d.getFullYear() : null,
          text, cats: catCell ? [...new Set([catCell, ...cats])] : cats,
        };
      }).filter((t) => t.text);
    }

    // 格式二：第一欄是集數，後面每一欄是一個人（Kai、Wayne、來賓…），一格一則
    // 「集名」「快樂tips時間」這兩欄是那一集的資料，不是人
    const titleCol = findCol(header, ["集名", "標題", "集數/標題"]);
    const timeCol = findCol(header, ["快樂tips時間", "開始時間", "開始時間戳記", "時間"]);
    const people = header.map((name, i) => ({ name, i }))
      .filter((p) => p.i > 0 && p.name && p.i !== titleCol && p.i !== timeCol);
    const cell = (r, i) => (i >= 0 && r[i] != null ? r[i].trim() : "");
    // Google 試算表會把「39:50」當成 39 小時 50 分，變成「39:50:00」；一集不會超過 3 小時，所以換回分:秒
    const normTime = (t) => {
      const m = t.match(/^(\d+):(\d{2}):(\d{2})(?::00)?$/);
      if (!m) return t;
      const [, a, b, c] = m;
      if (Number(a) >= 3) return `${Number(a)}:${b}`;
      if (Number(a) === 0) return `${Number(b)}:${c}`; // 0:58:52 → 58:52
      return `${Number(a)}:${b}:${c}`;
    };
    const list = [];
    let lastEp = 0;
    rows.slice(1).forEach((r) => {
      const epLabel = (r[0] || "").trim();
      const title = cell(r, titleCol), time = normTime(cell(r, timeCol));
      // 沒有集數的（例如特集）就排在前一集後面
      const ep = parseEp(epLabel);
      const pos = ep != null ? ep : lastEp + 0.5;
      if (ep != null) lastEp = ep;
      people.forEach(({ name, i }) => {
        const raw = (r[i] || "").trim();
        if (!raw) return;
        const { text, cats } = splitTags(raw);
        if (!text) return;
        list.push({ ep, pos, epLabel, title, time, who: name, link: "", year: null, text, cats });
      });
    });
    // 試算表裡列出的所有集數（包含還沒整理的），燈串會用到
    list.allEps = rows.slice(1).map((r) => parseEp(r[0] || "")).filter((n) => n != null);
    // 還沒整理的集數也記下集名，沒亮的燈滑過去才有東西看
    list.epInfo = new Map();
    rows.slice(1).forEach((r) => {
      const ep = parseEp((r[0] || "").trim());
      if (ep != null) list.epInfo.set(ep, { title: cell(r, titleCol), time: normTime(cell(r, timeCol)) });
    });
    return list;
  }

  // 網址後面加 ?local，就改讀網站裡的「試算表整理版.csv」，整理完先在本機看效果用
  const LOCAL_CSV = "試算表整理版.csv";
  const useLocal = new URLSearchParams(location.search).has("local");

  async function loadTips() {
    const url = useLocal ? LOCAL_CSV : config.sheetCsvUrl;
    if (url) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(res.status);
        const list = toTips(parseCSV(await res.text()));
        if (useLocal) showNotice(`現在讀的是網站裡的「${LOCAL_CSV}」，不是 Google 試算表。拿掉網址後面的 ?local 就會換回來。`);
        if (list.length) return list;
        showNotice("試算表讀到了，但裡面還沒有 tips。");
        return [];
      } catch (e) {
        showNotice("讀不到試算表。確認試算表已經「發布到網路」成 CSV，網址貼對了，再重新整理。");
        return [];
      }
    }
    showNotice("現在顯示的是示範資料。把試算表的 CSV 網址貼進 config.js，就會換成真的快樂tips。");
    return toTips(parseCSV(SAMPLE_CSV));
  }

  function showNotice(msg) { els.notice.textContent = msg; els.notice.hidden = false; }

  // ---------- Helpers ----------
  const epText = (t) => (t.ep != null ? `第 ${t.ep} 集` : t.epLabel || "");
  // 同一集的 tips 用這個認：有集數用集數，沒有就用第一欄寫的（例如「特集」）
  const epKey = (t) => (t.ep != null ? t.ep : t.epLabel);
  const posOf = (t) => (t.pos != null ? t.pos : t.ep);
  const timeText = (time) => `快樂tips 從 ${time} 開始`;
  const tipId = (i) => `tip-${i}`;
  const moodLabel = (cat) => MOOD_PHRASES[cat] || MOOD_PHRASES[cat.toLowerCase()] || cat;
  const whoText = (t) => (t.who ? (t.who === "來賓" ? "來賓推薦" : `${t.who} 推薦`) : "");

  function el(tag, attrs = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else n.setAttribute(k, v);
    }
    for (const c of [].concat(children)) if (c) n.append(c);
    return n;
  }

  const SVG_NS = "http://www.w3.org/2000/svg";
  function icon(id) {
    if (!id) return null;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", `#${id}`);
    svg.append(use);
    return svg;
  }
  const catIcon = (cat) => icon(MOOD_ICONS[moodLabel(cat)]);

  // 分享：手機用系統分享，電腦就複製到剪貼簿
  function shareText(t) {
    return `${t.text}\n—— 標準鳥生活 ${epText(t)}${t.who ? " " + whoText(t) : ""}`;
  }
  async function share(t, btn) {
    const text = shareText(t);
    const label = btn.textContent;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      btn.textContent = "已複製";
    } catch (e) {
      if (e && e.name === "AbortError") return;
      btn.textContent = "複製失敗";
    }
    setTimeout(() => { btn.textContent = label; }, 1600);
  }

  // 文字裡的網址變成可以點的連結（只用 textContent，不插入 HTML）
  function fillText(node, text) {
    node.replaceChildren();
    text.split(URL_RE).forEach((part, i) => {
      if (i % 2 === 1) {
        let label = part;
        try { const u = new URL(part); label = u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? "/…" : ""); } catch (e) { /* keep raw */ }
        node.append(el("a", { href: part, target: "_blank", rel: "noopener", text: label }));
      } else if (part) node.append(part);
    });
  }

  // ---------- Filters ----------
  function chipRow(container, options, current, onPick) {
    container.replaceChildren(...options.map(([value, label, iconId]) => {
      const b = el("button", { class: "mood", type: "button", "aria-pressed": String(value === current) },
        [icon(iconId), label]);
      b.addEventListener("click", () => onPick(value));
      return b;
    }));
  }

  function renderFilters() {
    // 情境（#標籤）：同一個情境說法只出現一次
    // 每個情境有幾則，最常用的排前面
    const phraseCount = new Map();
    tips.forEach((t) => new Set(t.cats.map(moodLabel)).forEach((p) => phraseCount.set(p, (phraseCount.get(p) || 0) + 1)));
    const phrases = [...phraseCount.keys()].sort((a, b) => phraseCount.get(b) - phraseCount.get(a));
    const hasMoods = phrases.length > 0;
    els.finderTitle.textContent = hasMoods ? "我今天……" : "找一則快樂tips";
    els.moods.hidden = !hasMoods;
    if (hasMoods) {
      // 先放最常用的幾個；收起來的時候，選到的那個如果排在後面，也要留著看得到
      const canFold = phrases.length > TOP_MOODS;
      let list = phrases;
      if (canFold && !moodsOpen) {
        list = phrases.slice(0, TOP_MOODS);
        if (phrases.indexOf(mood) >= TOP_MOODS) list.push(mood);
      }
      const extra = phrases.length - list.length;
      chipRow(els.moods, [[ALL, "什麼都想看"], ...list.map((p) => [p, p, MOOD_ICONS[p]])], mood,
        (v) => { mood = v; limit = FIRST_PAGE; renderFilters(); renderTips(); });
      if (canFold) {
        const toggle = el("button", { class: "mood mood--toggle", type: "button", "aria-expanded": String(moodsOpen),
          text: moodsOpen ? "收起來" : `更多心情（${extra}）` });
        toggle.addEventListener("click", () => {
          moodsOpen = !moodsOpen;
          renderFilters();
          // 打開後焦點留在第一個新出現的按鈕，收起來就回到切換按鈕
          const target = moodsOpen ? els.moods.children[TOP_MOODS + 1] : els.moods.querySelector(".mood--toggle");
          if (target) target.focus();
        });
        els.moods.append(toggle);
      }
    }

    // 誰推薦的
    const people = [...new Set(tips.map((t) => t.who).filter(Boolean))];
    els.peopleWrap.hidden = people.length < 2;
    if (people.length >= 2) {
      chipRow(els.people, [[ALL, "大家"], ...people.map((p) => [p, p])], person,
        (v) => { person = v; limit = FIRST_PAGE; renderFilters(); renderTips(); });
    }
  }

  function passesFilters(t) {
    if (mood !== ALL && !t.cats.some((c) => moodLabel(c) === mood)) return false;
    if (person !== ALL && t.who !== person) return false;
    return true;
  }

  // ---------- Search：同義詞 + 部分字詞也算 ----------
  const SEARCH_GROUPS = (config.searchWords || []).map((g) => g.map((w) => String(w).toLowerCase()).filter(Boolean));
  const STOP_CHARS = new Set([..."的了我你他她它是在有很想要好不會就也都個嗎呢吧啊喔怎麼什麼一點"]);
  const isHan = (c) => /\p{Script=Han}/u.test(c);

  function relatedWords(term) {
    const words = new Set();
    SEARCH_GROUPS.forEach((group) => {
      // 英文字要整個字對上才算（不然 airpods 會因為裡面有 ai 就找出 AI 的 tips）
      const inside = (small, big) => small.length > 1 && big.includes(small) &&
        (!/^[a-z0-9]+$/.test(small) || new RegExp(`(^|[^a-z0-9])${small}([^a-z0-9]|$)`).test(big));
      if (group.some((w) => w === term || inside(w, term) || inside(term, w))) {
        group.forEach((w) => { if (w !== term) words.add(w); });
      }
    });
    return [...words];
  }

  function haystack(t) {
    return `${t.text} ${t.title} ${t.who} ${t.cats.join(" ")} ${t.cats.map(moodLabel).join(" ")} ${t.ep ?? ""} ${t.epLabel}`.toLowerCase();
  }

  // 回傳 { score, exact }：完全符合 3 分、同義詞 2 分、一半以上的字對上 1 分
  // 短的英文字（例如 ai、app）要整個字對上，才不會在 Taipei、Daily 裡誤中
  const wordRe = new Map();
  function has(hay, w) {
    if (/^[a-z0-9]{1,4}$/.test(w)) {
      if (!wordRe.has(w)) wordRe.set(w, new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`));
      return wordRe.get(w).test(hay);
    }
    return hay.includes(w);
  }

  function scoreTip(t, terms) {
    const hay = haystack(t);
    let score = 0, exact = false;
    terms.forEach(({ term, related, chars }) => {
      if (has(hay, term)) { score += 3; exact = true; }
      else if (related.some((w) => has(hay, w))) score += 2;
      else if (chars.length >= 2 && chars.filter((c) => hay.includes(c)).length / chars.length >= 0.5) score += 1;
    });
    return { score, exact };
  }

  function parseQuery(q) {
    return q.toLowerCase().split(/\s+/).filter(Boolean).map((term) => ({
      term,
      related: relatedWords(term),
      chars: [...new Set([...term].filter((c) => isHan(c) && !STOP_CHARS.has(c)))],
    }));
  }

  // ---------- Tips list ----------
  function renderTips() {
    let shown = [];
    tips.forEach((t, i) => { if (passesFilters(t)) shown.push([t, i]); });
    let anyExact = true;
    if (query) {
      const terms = parseQuery(query);
      shown = shown.map(([t, i]) => ({ t, i, ...scoreTip(t, terms) }))
        .filter((r) => r.score > 0);
      // 有完全符合或同義詞的結果時，就不放只有「幾個字對上」的
      const best = Math.max(0, ...shown.map((r) => r.score));
      shown = shown.filter((r) => r.score >= (best >= 2 ? 2 : 1))
        .sort((a, b) => (b.score - a.score) || (a.i - b.i));
      anyExact = shown.some((r) => r.exact);
      shown = shown.map((r) => [r.t, r.i]);
    }

    // 選了心情或打了搜尋就全部列出來；只是隨便逛的話，先放最新幾則
    const total = shown.length;
    const paged = mood === ALL && !query;
    const visible = paged ? shown.slice(0, limit) : shown;
    const left = total - visible.length;
    els.moreTips.hidden = left <= 0;
    els.moreTips.textContent = `再看 ${Math.min(NEXT_PAGE, left)} 則（還有 ${left} 則）`;

    els.tips.replaceChildren(...visible.map(([t, i]) => {
      const len = [...t.text.replace(URL_RE, "")].length;
      const size = len <= 16 ? " tip--short" : len > 40 ? " tip--long" : "";
      const ep = el("div", { class: "tip__ep" });
      if (t.ep != null) { ep.append(String(t.ep)); ep.append(el("small", { text: "集" })); }
      else ep.textContent = t.epLabel;

      const text = el("p", { class: "tip__text", id: `${tipId(i)}-text` });
      fillText(text, t.text);

      // 長一點的 tips 先摺成三行；畫完之後 checkClamps 會把其實沒被切到的按鈕拿掉
      const lines = t.text.split("\n").length;
      const long = lines > 3 || len > 60;
      let more = null;
      if (long) {
        text.classList.add("is-clamped");
        more = el("button", { class: "tip__more", type: "button", "aria-expanded": "false", "aria-controls": text.id, text: "看全部" });
        more.addEventListener("click", () => {
          const open = text.classList.toggle("is-clamped") === false;
          more.setAttribute("aria-expanded", String(open));
          more.textContent = open ? "收起來" : "看全部";
        });
      }

      const shareBtn = el("button", { class: "share", type: "button", text: "分享" });
      shareBtn.addEventListener("click", () => share(t, shareBtn));

      const meta = el("div", { class: "tip__meta" }, [
        t.who ? el("span", { class: "tip__who", text: whoText(t) }) : null,
        ...t.cats.map((c) => el("span", { class: "tip__cat" }, [catIcon(c), c])),
        t.title ? el("span", { class: "tip__title", text: `〈${t.title}〉` }) : null,
        t.time ? el("span", { class: "tip__time", text: `${t.time} 開始` }) : null,
        t.link ? el("a", { class: "tip__listen", href: t.link, target: "_blank", rel: "noopener", text: "收聽這集" }) : null,
        shareBtn,
      ]);
      return el("li", { class: "tip" + size, id: tipId(i) }, [ep, el("div", {}, [text, more, meta])]);
    }));

    els.count.textContent = !total ? ""
      : !anyExact ? `沒有剛好寫到「${query}」的，這 ${total} 則可能有關`
      : left > 0 ? `最新的 ${visible.length} 則，總共 ${total} 則`
      : `找到 ${total} 則`;
    els.empty.hidden = total > 0 || !tips.length;
    checkClamps();
    refreshScroll();
  }

  // 左邊欄比畫面高的時候（例如打開「更多心情」），改成捲到底才固定，
  // 這樣搜尋框一直看得到，不會卡在畫面下面
  function fitSide() {
    const side = document.querySelector(".finder__side");
    if (!side) return;
    const gap = 24;
    side.style.top = `${Math.min(gap, window.innerHeight - side.offsetHeight - gap)}px`;
  }
  const sideEl = document.querySelector(".finder__side");
  if (sideEl && "ResizeObserver" in window) new ResizeObserver(fitSide).observe(sideEl);
  window.addEventListener("resize", fitSide);

  // 摺起來的 tips：三行就放得下的，就不要「看全部」按鈕
  function checkClamps() {
    els.tips.querySelectorAll(".tip__more").forEach((btn) => {
      const text = document.getElementById(btn.getAttribute("aria-controls"));
      if (!text) return;
      const open = btn.getAttribute("aria-expanded") === "true";
      if (open) return;
      text.classList.add("is-clamped");
      const cut = text.scrollHeight > text.clientHeight + 2;
      text.classList.toggle("is-clamped", cut);
      btn.hidden = !cut;
    });
  }
  let clampTimer;
  window.addEventListener("resize", () => { clearTimeout(clampTimer); clampTimer = setTimeout(checkClamps, 150); });

  // 列表長度變了，ScrollTrigger 要重新算位置
  let refreshTimer;
  function refreshScroll(now) {
    if (!hasST) return;
    clearTimeout(refreshTimer);
    if (now) window.ScrollTrigger.refresh();
    else refreshTimer = setTimeout(() => window.ScrollTrigger.refresh(), 100);
  }

  // 區塊標題：捲到的時候從下面滑上來（每個只播一次）
  function titleScrollIn() {
    if (!hasST || reduceMotion) return;
    const gsap = window.gsap;
    gsap.from(".finder__title", {
      y: 36, opacity: 0, duration: 0.8, ease: "power3.out",
      scrollTrigger: { trigger: ".finder__title", start: "top 88%", once: true },
    });
    gsap.from(".lights__title .keep", {
      y: 44, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.12,
      scrollTrigger: { trigger: ".lights__title", start: "top 85%", once: true },
    });
  }

  // ---------- Sip (hero) ----------
  function visibleStraw() {
    // SVG 沒有 offsetParent，用有沒有佔位置來判斷看不看得到
    return [...document.querySelectorAll(".straw")].find((s) => s.getClientRects().length > 0);
  }

  function sip() {
    if (!tips.length) return;
    let i;
    do { i = Math.floor(Math.random() * tips.length); } while (tips.length > 1 && i === lastSip);
    lastSip = i;
    const t = tips[i];

    const reveal = () => {
      els.slipIdle.hidden = true;
      els.slipTip.hidden = false;
      fillText(els.slipText, t.text);
      els.slipText.classList.toggle("is-long", [...t.text].length > 40);
      els.slipMeta.textContent = [epText(t), t.title ? `〈${t.title}〉` : "", whoText(t), ...t.cats].filter(Boolean).join("　");
      slipTip = t;
      els.sip.disabled = false; els.again.disabled = false;
    };

    els.sip.disabled = true; els.again.disabled = true;
    // 有 3D 吸管就用 3D 的；沒有就用平面吸管
    if (window.Hero3D) { window.Hero3D.sip(1100).then(reveal); return; }
    const straw = visibleStraw();
    if (straw) straw.classList.add("is-lit");
    if (reduceMotion || !straw) { reveal(); return; }
    straw.classList.add("is-flowing");
    setTimeout(() => { straw.classList.remove("is-flowing"); reveal(); }, 900);
  }
  let slipTip = null;

  // ---------- Lights timeline ----------
  function renderLights() {
    // 一集一顆燈
    const byEp = new Map();
    tips.forEach((t, i) => {
      const key = t.ep != null ? t.ep : t.epLabel;
      if (!byEp.has(key)) byEp.set(key, { t, i, n: 0 });
      byEp.get(key).n++;
    });
    // 試算表有列出、但還沒整理的集數，也放一顆不亮的燈
    allEps.forEach((ep) => {
      if (byEp.has(ep)) return;
      const info = epInfo.get(ep) || {};
      byEp.set(ep, { t: { ep, pos: ep, epLabel: `EP${ep}`, year: null, title: info.title || "", time: info.time || "" }, i: -1, n: 0 });
    });
    const eps = [...byEp.values()];
    const hasYears = eps.some(({ t }) => t.year);
    // 「整理了幾集」只算有集數的，特集不算
    const numbered = eps.filter((e) => e.t.ep != null);
    const doneEps = numbered.filter((e) => e.n > 0).length;

    // 分成兩段，手機上只會在逗號後面換行
    els.lightsTitle.replaceChildren(
      el("span", { class: "keep", text: hasYears ? "每一年的快樂，" : "每一集的快樂，" }),
      el("span", { class: "keep", text: "串成一條燈" }),
    );
    els.lightsLede.textContent = numbered.length > doneEps
      ? `目前整理了 ${doneEps} 集，總共 ${numbered.length} 集。亮著的燈點一下，就能看那一集的 tips。`
      : "一顆燈是一集。點一下，就能看那一集的 tips。";

    const groups = new Map();
    const maxEp = Math.max(0, ...eps.map((e) => e.t.ep ?? 0));
    eps.forEach((e) => {
      let key;
      if (hasYears) key = e.t.year ? String(e.t.year) : "其他";
      else if (posOf(e.t) != null) { const s = Math.floor((posOf(e.t) - 1) / 50) * 50 + 1; key = `${s}–${Math.min(s + 49, maxEp)}集`; }
      else key = "其他";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });

    const minEp = (items) => Math.min(...items.map((e) => posOf(e.t) ?? Infinity));
    const ordered = [...groups.entries()].sort((a, b) => minEp(a[1]) - minEp(b[1]));
    const rows = ordered.map(([label, items]) => {
      items.sort((a, b) => (posOf(a.t) ?? 0) - (posOf(b.t) ?? 0));
      let litIndex = 0;
      const wire = el("div", { class: "wire" }, items.map(({ t, i, n: count }) => {
        if (!count) {
          // 沒亮的燈：滑過去看集名，點了打開一張只有集名和收聽連結的卡片
          // tabindex -1：不放進 Tab 順序，免得鍵盤要按過幾十顆還沒整理的燈
          const off = el("button", { class: "bulb bulb--off", type: "button", tabindex: "-1",
            "aria-label": `${epText(t)}${t.title ? `「${t.title}」` : ""}，還沒整理`, "aria-expanded": "false" });
          off.addEventListener("click", () => { hidePeek(); openEpCard(off, epKey(t), t); });
          off.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch" && openBulb !== off) showPeek(off, epKey(t), t); });
          off.addEventListener("pointerleave", hidePeek);
          return off;
        }
        const desc = `${epText(t)}，${count} 則快樂tips`;
        const b = el("button", { class: "bulb", type: "button", "aria-label": desc, "aria-expanded": "false" });
        b.style.setProperty("--c", `var(${LED[(t.ep ?? litIndex) % LED.length]})`);
        b.style.setProperty("--d", reduceMotion ? "0s" : `${Math.min(litIndex * 0.06, 1.4)}s`);
        litIndex++;
        b.addEventListener("click", () => { hidePeek(); openEpCard(b, epKey(t)); });
        // 卡片已經打開的那顆燈，就不用再跳預覽
        b.addEventListener("pointerenter", (e) => { if (e.pointerType !== "touch" && openBulb !== b) showPeek(b, epKey(t)); });
        b.addEventListener("pointerleave", hidePeek);
        b.addEventListener("focus", () => { if (openBulb !== b) showPeek(b, epKey(t)); });
        b.addEventListener("blur", hidePeek);
        return b;
      }));
      return el("div", { class: "lights__row" }, [el("div", { class: "lights__year", text: label }), wire]);
    });
    openBulb = null;
    els.rows.replaceChildren(...rows);
    document.getElementById("lights").hidden = rows.length === 0;

    const all = els.rows.querySelectorAll(".lights__row");
    if (reduceMotion || !("IntersectionObserver" in window)) { all.forEach((r) => r.classList.add("is-lit")); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-lit"); io.unobserve(e.target); } });
    }, { threshold: 0.4 });
    all.forEach((r) => io.observe(r));
  }

  // 燈泡預覽：滑過或用鍵盤移到燈泡上，顯示那一集的 tips
  function showPeek(bulb, key, placeholder) {
    const items = placeholder ? [] : tips.filter((t) => epKey(t) === key);
    if (!items.length && !placeholder) return;
    const first = items[0] || placeholder;
    els.peek.replaceChildren(
      el("p", { class: "peek__ep", text: epText(first) }),
      first.title ? el("p", { class: "peek__title", text: first.title }) : null,
      placeholder ? el("p", { class: "peek__tip", text: "還沒整理" }) : null,
      ...items.slice(0, 3).map((t) => {
        const plain = t.text.replace(URL_RE, "").replace(/\s+/g, " ").trim();
        const short = [...plain].length > 34 ? [...plain].slice(0, 34).join("") + "…" : plain;
        return el("p", { class: "peek__tip" }, [t.who ? el("b", { text: `${t.who}　` }) : null, short]);
      }),
    );
    els.peek.hidden = false;
    const host = els.peek.offsetParent.getBoundingClientRect();
    const r = bulb.getBoundingClientRect();
    const w = els.peek.offsetWidth, h = els.peek.offsetHeight;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - host.left - w / 2, host.width - w - 8));
    els.peek.style.left = `${left}px`;
    els.peek.style.top = `${r.top - host.top - h - 6}px`;
  }
  function hidePeek() { els.peek.hidden = true; }

  // 點燈泡：在那一排燈下面打開一張卡片，放那一集的 tips（不捲動、不動到上面的列表）
  let openBulb = null;
  function closeEpCard(returnFocus) {
    const card = els.rows.querySelector(".ep-card");
    if (card) card.remove();
    if (openBulb) {
      openBulb.setAttribute("aria-expanded", "false");
      if (returnFocus) openBulb.focus();
    }
    openBulb = null;
  }
  // 卡片上方：第幾集、集名，還有「收聽這集」和快樂tips 從幾分開始
  function epHead(first, label, close) {
    const url = listenUrl(first);
    const listen = url || first.time
      ? el("p", { class: "ep-card__listen" }, [
          url ? el("a", { href: url, target: "_blank", rel: "noopener", text: "收聽這集" }) : null,
          first.time ? el("span", { class: "ep-card__time", text: timeText(first.time) }) : null,
        ])
      : null;
    return el("div", { class: "ep-card__head" }, [
      el("div", {}, [
        el("p", { class: "ep-card__ep", text: label }),
        first.title ? el("p", { class: "ep-card__title", text: first.title }) : null,
        listen,
      ]),
      close,
    ]);
  }
  // placeholder：還沒整理的集數（沒亮的燈）只有集名，卡片裡放一句邀請
  function openEpCard(bulb, key, placeholder) {
    if (openBulb === bulb) { closeEpCard(false); return; }
    closeEpCard(false);
    const items = placeholder ? [] : tips.filter((t) => epKey(t) === key);
    if (!items.length && !placeholder) return;
    const first = items[0] || placeholder, label = epText(first);
    const close = el("button", { class: "ep-card__close", type: "button", "aria-label": "關掉這張卡片", text: "關掉" });
    close.addEventListener("click", () => closeEpCard(true));
    const card = el("div", { class: "ep-card", id: "ep-card", role: "region", "aria-label": `${label}的快樂tips` }, [
      epHead(first, label, close),
      placeholder ? el("p", { class: "ep-card__empty", text: "這集的快樂tips 還沒整理。有聽到的話，歡迎寫信告訴我！" }) : null,
      ...items.map((t) => {
        const text = el("p", { class: "ep-card__text" });
        fillText(text, t.text);
        const shareBtn = el("button", { class: "share", type: "button", text: "分享" });
        shareBtn.addEventListener("click", () => share(t, shareBtn));
        return el("div", { class: "ep-card__tip" }, [
          text,
          el("div", { class: "tip__meta" }, [
            t.who ? el("span", { class: "tip__who", text: whoText(t) }) : null,
            ...t.cats.map((c) => el("span", { class: "tip__cat" }, [catIcon(c), c])),
            shareBtn,
          ]),
        ]);
      }),
    ]);
    card.addEventListener("keydown", (e) => { if (e.key === "Escape") closeEpCard(true); });
    bulb.closest(".lights__row").append(card);
    bulb.setAttribute("aria-expanded", "true");
    openBulb = bulb;
    // 卡片下緣跑出畫面的話，輕輕往下捲到剛好看得到
    const r = card.getBoundingClientRect();
    if (r.bottom > innerHeight) window.scrollBy({ top: Math.min(r.bottom - innerHeight + 16, r.top - 16), behavior: reduceMotion ? "auto" : "smooth" });
  }

  // ---------- GSAP + ScrollTrigger ----------
  const hasST = !!(window.gsap && window.ScrollTrigger);
  if (hasST) window.gsap.registerPlugin(window.ScrollTrigger);

  // 首屏分層視差：背景慢、前景快（越前面的東西往上跑得越快）
  function parallax() {
    const rays = document.querySelector(".hero__rays");
    const hero = document.querySelector(".hero");
    if (!rays || reduceMotion) return;
    if (hasST) {
      const gsap = window.gsap;
      const mm = gsap.matchMedia();
      const layers = (s) => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true },
        });
        tl.to(".hero__rays", { yPercent: 14, rotation: 6 }, 0)          // 最遠：幾乎不動
          .to(".hero__print", { y: 60 * s }, 0)                          // 網點：比背景快一點
          .to(".hero__text", { y: -70 * s }, 0)                          // 前景：往上跑
          .to(".hero__stage", { y: -130 * s }, 0)                        // 更前面
          .to(".slip", { y: -180 * s }, 0);                              // 最前面：跑最快
      };
      mm.add("(min-width: 861px)", () => layers(1));
      mm.add("(max-width: 860px)", () => layers(0.35));
      return;
    }
    let ticking = false;
    const update = () => {
      const y = Math.min(window.scrollY, hero.offsetHeight);
      rays.style.transform = `translate3d(0, ${y * 0.35}px, 0) rotate(${y * 0.03}deg)`;
      ticking = false;
    };
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  }

  // ---------- Listen links ----------
  function renderListen() {
    const links = (config.listenLinks || []).filter((l) => l && l.url);
    els.listen.replaceChildren(...links.map((l) =>
      el("a", { href: l.url, target: "_blank", rel: "noopener", text: `在 ${l.name} 收聽` })));
  }

  // ---------- Init ----------
  let searchTimer;
  els.moreTips.addEventListener("click", () => {
    const first = limit;
    limit += NEXT_PAGE;
    renderTips();
    // 讓鍵盤使用者接著讀新放出來的第一則
    const row = els.tips.children[first];
    if (row) { row.tabIndex = -1; row.focus({ preventScroll: true }); }
  });
  els.search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { query = els.search.value.trim(); limit = FIRST_PAGE; renderTips(); }, 120);
  });
  els.sip.addEventListener("click", sip);
  els.again.addEventListener("click", sip);
  els.slipShare.addEventListener("click", () => { if (slipTip) share(slipTip, els.slipShare); });

  // ---------- 開場標題：字像貼紙一樣一個個彈上來（只播一次） ----------
  function titleIntro() {
    const h1 = document.querySelector(".hero__title");
    if (!h1) return;
    const full = h1.textContent;
    const lines = h1.innerHTML.split(/<br\s*\/?>/i).map((s) => s.replace(/<[^>]+>/g, ""));
    h1.setAttribute("aria-label", full);
    h1.replaceChildren(...lines.flatMap((line, li) => {
      const wrap = el("span", { class: "line", "aria-hidden": "true" },
        [...line].map((ch) => el("span", { class: "char", text: ch })));
      return li < lines.length - 1 ? [wrap, document.createElement("br")] : [wrap];
    }));
    if (reduceMotion || !window.gsap) return;
    window.gsap.from(h1.querySelectorAll(".char"), {
      yPercent: 70, scale: 0.4, opacity: 0,
      rotation: () => window.gsap.utils.random(-16, 16),
      duration: 0.65, ease: "back.out(2.4)", stagger: 0.06, delay: 0.15,
      clearProps: "transform,opacity",
    });
  }

  // ---------- 印刷質感：邊緣用 Bayer 網點壓暗，像老海報（靜態，畫一次） ----------
  function printTexture() {
    const canvas = document.querySelector(".hero__print");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
    const draw = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      const cell = w < 600 ? 3 : 4;
      canvas.width = w; canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "rgba(23,16,13,0.55)";
      const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const nx = (x / cols - 0.5) * 2, ny = (y / rows - 0.5) * 2;
          const d = Math.sqrt(nx * nx * 0.7 + ny * ny * 1.1);
          const shade = Math.max(0, Math.min(1, (d - 0.55) / 0.75)) * 0.75;
          if (shade > BAYER[(y % 4) * 4 + (x % 4)]) ctx.fillRect(x * cell, y * cell, cell - 1, cell - 1);
        }
      }
    };
    draw();
    let t;
    new ResizeObserver(() => { clearTimeout(t); t = setTimeout(draw, 150); }).observe(canvas);
  }

  titleIntro();
  printTexture();
  parallax();
  motionPref();

  // 電腦關掉「動畫效果」時的小提醒，和頁尾的動畫開關
  function motionPref() {
    const m = window.MOTION;
    if (!m) return;
    const save = (v) => { try { localStorage.setItem("motion", v); } catch (e) {} };
    const note = document.getElementById("motion-note");
    const pref = document.getElementById("motion-pref");
    const state = document.getElementById("motion-state");
    const toggle = document.getElementById("motion-toggle");

    // 第一次來、電腦又關著動畫：跳出提醒
    if (m.system && !m.pick) note.hidden = false;
    document.getElementById("motion-on").addEventListener("click", () => { save("on"); location.reload(); });
    document.getElementById("motion-off").addEventListener("click", () => {
      save("off");
      note.hidden = true;
      showPref(true);
      toggle.focus();
    });

    // 頁尾：電腦關著動畫，或訪客選過，才顯示開關
    function showPref(off) {
      pref.hidden = false;
      state.textContent = off ? "這個網站的動畫目前關著。" : "這個網站的動畫目前開著。";
      toggle.textContent = off ? "打開動畫" : "關掉動畫";
    }
    if (m.system || m.pick) showPref(m.off);
    toggle.addEventListener("click", () => {
      const turnOn = toggle.textContent === "打開動畫";
      save(turnOn ? "on" : "off");
      location.reload();
    });
  }
  renderListen();
  loadTips().then((list) => {
    allEps = list.allEps || [];
    epInfo = list.epInfo || new Map();
    // 新的集數在前；同一集照試算表的欄位順序
    tips = list.map((t, k) => ({ t, k }))
      .sort((a, b) => ((posOf(b.t) ?? -1) - (posOf(a.t) ?? -1)) || (a.k - b.k))
      .map(({ t }) => t);
    els.slipCount.textContent = tips.length;
    els.sip.disabled = tips.length === 0;
    renderFilters();
    renderTips();
    renderLights();
    titleScrollIn();
    // 楷體比較晚載入的話，換行位置會變：載完再判斷一次哪些要摺、重算捲動位置和左邊欄
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { checkClamps(); fitSide(); refreshScroll(); });
    }
  });
})();
