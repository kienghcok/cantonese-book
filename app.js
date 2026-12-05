(function () {
  const data = window.TEXTBOOK_DATA;
  if (!data || !Array.isArray(data.lessons) || !data.lessons.length) return;

  const STORAGE_KEY = "jyut_textbook_prefs_v2";
  const PARTS = ["上編", "中編", "下編"];
  const TABS = [
    { key: "dialogue", icon: "💬", label: "課文對話" },
    { key: "vocab", icon: "🗂️", label: "詞彙卡片" },
    { key: "grammar", icon: "📘", label: "語音語法" },
    { key: "culture", icon: "🍵", label: "趣談傳意" },
    { key: "practice", icon: "✏️", label: "練習朗讀" }
  ];

  function loadPrefs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          lessonId: state.currentLessonId,
          showPinyin: state.showPinyin,
          showMandarin: state.showMandarin,
          playbackRate: state.playbackRate
        })
      );
    } catch {
      // 忽略受限環境
    }
  }

  const saved = loadPrefs();
  const initialLesson = data.lessons.some((l) => l.id === saved.lessonId)
    ? saved.lessonId
    : data.lessons[0].id;

  const state = {
    currentLessonId: initialLesson,
    currentTab: "dialogue",
    showPinyin: saved.showPinyin !== false,
    showMandarin: saved.showMandarin !== false,
    playbackRate: saved.playbackRate === 0.75 ? 0.75 : 1.0,
    loadedFilePath: "",
    playToken: 0,
    segmentStart: 0,
    segmentEnd: null,
    isSeeking: false,
    currentPlayingEl: null,
    playAllQueue: null,
    playAllBtn: null,
    toastTimer: null
  };

  const audio = new Audio();
  audio.preload = "auto";

  const els = {
    bookTitle: document.getElementById("bookTitle"),
    bookSubtitle: document.getElementById("bookSubtitle"),
    lessonNav: document.getElementById("lessonNav"),
    lessonContainer: document.getElementById("lessonContainer"),
    togglePinyinBtn: document.getElementById("togglePinyinBtn"),
    toggleMandarinBtn: document.getElementById("toggleMandarinBtn"),
    speedToggleBtn: document.getElementById("speedToggleBtn"),
    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebarOverlay"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    miniPlayer: document.getElementById("miniPlayer"),
    miniPlayerText: document.getElementById("miniPlayerText"),
    miniProgressFill: document.getElementById("miniProgressFill"),
    miniStopBtn: document.getElementById("miniStopBtn"),
    toast: document.getElementById("toast")
  };

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2400);
  }

  function parseTimeToSeconds(str) {
    if (!str) return null;
    const clean = str.trim();
    if (!clean.includes(":")) {
      const num = parseFloat(clean);
      return Number.isNaN(num) ? null : num;
    }
    const parts = clean.split(":").map(Number);
    if (parts.some(Number.isNaN)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  // ==================== 音頻播放引擎 ====================
  function clearPlayingUI() {
    if (state.currentPlayingEl) {
      state.currentPlayingEl.classList.remove("is-playing");
      const iconEl = state.currentPlayingEl.querySelector(".js-play-icon");
      if (iconEl) iconEl.textContent = "▶";
      state.currentPlayingEl = null;
    }
    if (state.playAllBtn) {
      state.playAllBtn.textContent = "▶ 連播課文";
      state.playAllBtn = null;
    }
    els.miniPlayer.classList.remove("show");
    els.miniProgressFill.style.width = "0%";
    document.body.classList.remove("audio-active");
  }

  function stopAudio() {
    state.playToken += 1;
    state.playAllQueue = null;
    state.isSeeking = false;
    state.segmentEnd = null;
    audio.pause();
    audio.muted = false;
    clearPlayingUI();
  }

  function finishCurrentSegment() {
    if (state.playAllQueue && state.playAllQueue.length) {
      const next = state.playAllQueue.shift();
      playSegment(next.src, next.el, next.label, true);
      if (next.el) next.el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }
    stopAudio();
  }

  function playSegment(src, targetEl, labelText, keepQueue) {
    if (!keepQueue && state.currentPlayingEl === targetEl && !audio.paused) {
      stopAudio();
      return;
    }

    const token = ++state.playToken;
    if (!keepQueue) {
      state.playAllQueue = null;
      if (state.playAllBtn) {
        state.playAllBtn.textContent = "▶ 連播課文";
        state.playAllBtn = null;
      }
    }

    if (state.currentPlayingEl) {
      state.currentPlayingEl.classList.remove("is-playing");
      const oldIcon = state.currentPlayingEl.querySelector(".js-play-icon");
      if (oldIcon) oldIcon.textContent = "▶";
    }

    if (!src) {
      stopAudio();
      showToast("尚未配置此段音頻（可在 data.js 的 audio 欄位填入 MP3 路徑）");
      return;
    }

    const [rawPath, startStr, endStr] = src.split("|");
    const filePath = rawPath.trim();
    const parsedStart = parseTimeToSeconds(startStr);
    const startTime = parsedStart !== null ? parsedStart : 0;
    const endTime = parseTimeToSeconds(endStr);

    state.segmentStart = startTime;
    state.segmentEnd = endTime;
    state.currentPlayingEl = targetEl;

    if (targetEl) {
      targetEl.classList.add("is-playing");
      const iconEl = targetEl.querySelector(".js-play-icon");
      if (iconEl) iconEl.textContent = "■";
    }

    els.miniPlayerText.textContent = labelText || "正在播放錄音...";
    els.miniProgressFill.style.width = "0%";
    els.miniPlayer.classList.add("show");
    document.body.classList.add("audio-active");

    const sameFileLoaded = state.loadedFilePath === filePath && audio.readyState >= 1;

    if (sameFileLoaded) {
      audio.muted = false;
      audio.playbackRate = state.playbackRate;
      if (Math.abs(audio.currentTime - startTime) > 0.05) {
        state.isSeeking = true;
        audio.currentTime = startTime;
      } else {
        state.isSeeking = false;
      }
    } else {
      state.loadedFilePath = filePath;
      state.isSeeking = startTime > 0;
      audio.muted = startTime > 0;
      audio.src = filePath;
      audio.load();

      audio.addEventListener(
        "loadedmetadata",
        () => {
          if (state.playToken !== token) return;
          audio.playbackRate = state.playbackRate;
          if (startTime > 0) {
            audio.currentTime = startTime;
          } else {
            state.isSeeking = false;
            audio.muted = false;
          }
        },
        { once: true }
      );
    }

    audio.playbackRate = state.playbackRate;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch((err) => {
        if (state.playToken !== token || (err && err.name === "AbortError")) return;
        stopAudio();
        showToast("找不到音頻文件：" + filePath);
      });
    }
  }

  audio.addEventListener("seeked", () => {
    state.isSeeking = false;
    audio.muted = false;
  });

  audio.addEventListener("timeupdate", () => {
    if (audio.paused || audio.seeking || state.isSeeking) return;
    const effectiveEnd = state.segmentEnd !== null ? state.segmentEnd : (audio.duration || 0);
    const span = effectiveEnd - state.segmentStart;
    if (span > 0) {
      const pct = Math.min(100, Math.max(0, ((audio.currentTime - state.segmentStart) / span) * 100));
      els.miniProgressFill.style.width = pct + "%";
    }
    if (state.segmentEnd !== null && audio.currentTime >= state.segmentEnd) {
      finishCurrentSegment();
    }
  });

  audio.addEventListener("ended", finishCurrentSegment);

  audio.addEventListener("error", () => {
    if (!state.loadedFilePath) return;
    const badPath = state.loadedFilePath;
    state.loadedFilePath = "";
    stopAudio();
    showToast("音頻載入失敗，請確認路徑：" + badPath);
  });

  function startPlayAll(btn) {
    if (state.playAllBtn === btn) {
      stopAudio();
      return;
    }
    const rows = Array.from(els.lessonContainer.querySelectorAll(".dialogue-row[data-audio]"));
    const queue = rows
      .filter((row) => row.dataset.audio && row.dataset.audio.trim())
      .map((row) => ({ src: row.dataset.audio, el: row, label: row.dataset.label }));

    if (!queue.length) {
      showToast("本課課文尚未配置音頻");
      return;
    }

    stopAudio();
    state.playAllBtn = btn;
    btn.textContent = "■ 停止連播";
    const first = queue.shift();
    state.playAllQueue = queue;
    playSegment(first.src, first.el, first.label, true);
  }

  // ==================== 共用渲染輔助 ====================
  function renderDialogueRow(item, num) {
    return `
      <div class="dialogue-row interactive-tile js-audio-trigger" data-audio="${esc(item.audio || "")}" data-label="${esc(item.cantonese || item.word || "")}">
        <div class="audio-circle js-play-icon">▶</div>
        <div class="dialogue-content">
          <div class="dialogue-top-line">
            <span class="line-num">${String(num).padStart(2, "0")}</span>
            <div class="text-cantonese">${esc(item.cantonese || item.word || "")}</div>
          </div>
          ${item.pinyin ? `<div class="text-pinyin pinyin-el">${esc(item.pinyin)}</div>` : ""}
          ${item.mandarin || item.meaning ? `<div class="text-mandarin mandarin-el">${esc(item.mandarin || item.meaning)}</div>` : ""}
        </div>
      </div>
    `;
  }

  function renderVocabGrid(list) {
    return `<div class="vocab-grid">${list
      .map((v) => `
        <div class="vocab-card interactive-tile js-audio-trigger" data-audio="${esc(v.audio || "")}" data-label="${esc(v.word)}">
          <div class="vocab-top">
            <span class="vocab-word">${esc(v.word)}</span>
            <span class="vocab-play-mini js-play-icon">▶</span>
          </div>
          ${v.pinyin ? `<div class="text-pinyin pinyin-el">${esc(v.pinyin)}</div>` : ""}
          ${v.meaning ? `<div class="text-mandarin mandarin-el">${esc(v.meaning)}</div>` : ""}
        </div>
      `)
      .join("")}</div>`;
  }

  // 替代傳統表格的響應式定義卡片組
  function renderDefCards(cards) {
    if (!cards || !cards.length) return "";
    return `<div class="def-card-grid">${cards
      .map((c) => `
        <div class="def-card">
          <div class="def-card-head">
            <span class="def-term">${esc(c.term)}</span>
            ${c.mandarin ? `<span class="def-mandarin-pill mandarin-el">${esc(c.mandarin)}</span>` : ""}
          </div>
          ${c.pinyin ? `<div class="text-pinyin pinyin-el">${esc(c.pinyin)}</div>` : ""}
          ${c.desc ? `<div class="def-desc">${esc(c.desc)}</div>` : ""}
          ${c.example ? `<div class="def-example">${esc(c.example)}</div>` : ""}
        </div>
      `)
      .join("")}</div>`;
  }

  // 重點理解 & 語法講解通用塊渲染器
  function renderExplanationBlocks(blocks) {
    return blocks
      .map((g) => {
        const bulletsHtml = (g.bullets && g.bullets.length)
          ? `<ul class="grammar-bullets">${g.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
          : "";

        const pairsHtml = (g.pairs && g.pairs.length)
          ? g.pairs
              .map((p) => `
                <div class="compare-pair">
                  <div class="compare-col"><span class="compare-tag tag-yue">粵</span><strong>${esc(p.cantonese)}</strong></div>
                  <div class="compare-col mandarin-el"><span class="compare-tag tag-pth">普</span><span>${esc(p.mandarin)}</span></div>
                </div>
              `)
              .join("")
          : "";

        const subBlocksHtml = (g.subBlocks && g.subBlocks.length)
          ? g.subBlocks
              .map((sb) => `
                <div class="grammar-subblock">
                  ${sb.subtitle ? `<div class="grammar-subtitle">${esc(sb.subtitle)}</div>` : ""}
                  ${sb.desc ? `<p class="grammar-desc">${esc(sb.desc)}</p>` : ""}
                  ${(sb.pairs || [])
                    .map((p) => `
                      <div class="compare-pair">
                        <div class="compare-col"><span class="compare-tag tag-yue">粵</span><strong>${esc(p.cantonese)}</strong></div>
                        <div class="compare-col mandarin-el"><span class="compare-tag tag-pth">普</span><span>${esc(p.mandarin)}</span></div>
                      </div>
                    `)
                    .join("")}
                </div>
              `)
              .join("")
          : "";

        const cardsHtml = g.cards && g.cards.length
          ? `${g.cardsTitle ? `<div class="sub-heading">${esc(g.cardsTitle)}</div>` : ""}${renderDefCards(g.cards)}`
          : "";

        const noteHtml = g.note ? `<div class="grammar-note">${esc(g.note)}</div>` : "";

        return `
          <div class="grammar-block">
            ${g.title ? `<h4>${esc(g.title)}</h4>` : ""}
            ${g.explanation ? `<p class="grammar-desc">${esc(g.explanation)}</p>` : ""}
            ${bulletsHtml}
            ${pairsHtml}
            ${subBlocksHtml}
            ${noteHtml}
            ${cardsHtml}
          </div>
        `;
      })
      .join("");
  }

  // ==================== 視圖渲染 ====================
  function renderNav() {
    const html = PARTS.map((partName) => {
      const partLessons = data.lessons.filter((l) => l.part === partName);
      if (!partLessons.length) return "";
      const items = partLessons
        .map((lesson) => {
          const isActive = lesson.id === state.currentLessonId ? "active" : "";
          const paddedId = String(lesson.id).padStart(2, "0");
          return `
            <button type="button" class="nav-item ${isActive}" data-lesson-id="${lesson.id}">
              <span class="nav-num">${paddedId}</span>
              <span>${esc(lesson.title || "未命名課程")}</span>
            </button>
          `;
        })
        .join("");
      return `<div class="nav-group-title">${esc(partName)}</div>${items}`;
    }).join("");
    els.lessonNav.innerHTML = html;
  }

  function renderLessonHeader(lesson) {
    const paddedId = String(lesson.id).padStart(2, "0");
    const lead = lesson.leadSentence;
    const hasLead = Boolean(lead && (lead.cantonese || lead.pinyin || lead.mandarin));

    const leadHtml = hasLead
      ? `<div class="lead-quote">
           ${lead.cantonese ? `<div class="lead-cantonese">${esc(lead.cantonese)}</div>` : ""}
           ${lead.pinyin ? `<div class="lead-pinyin pinyin-el">${esc(lead.pinyin)}</div>` : ""}
           ${lead.mandarin ? `<div class="lead-mandarin mandarin-el">${esc(lead.mandarin)}</div>` : ""}
         </div>`
      : "";

    return `
      <header class="lesson-header">
        <div class="lesson-title-group">
          <span class="lesson-meta">${esc(lesson.part)} · 第 ${paddedId} 課</span>
          <h2 class="lesson-title">${esc(lesson.title)}</h2>
          ${lesson.pinyinTitle ? `<span class="lesson-pinyin pinyin-el">${esc(lesson.pinyinTitle)}</span>` : ""}
        </div>
        ${leadHtml}
      </header>
    `;
  }

function renderPhoneticsCard(ph) {
    if (ph === null) return "";
    if (!ph || (!ph.topic && !ph.note && !(ph.chart && ph.chart.length) && !(ph.examples && ph.examples.length))) {
      return `<section class="section-card"><h3 class="section-title">五（一）語音講解</h3><div class="empty-slot">尚未填入語音講解（data.js → phonetics）</div></section>`;
    }

    const fullAudioBtn = ph.fullAudio
      ? `<button type="button" class="pill-btn accent-btn js-audio-trigger" data-audio="${esc(ph.fullAudio)}" data-label="語音講解錄音"><span class="js-play-icon">▶</span> 播放整節錄音</button>`
      : "";

    // 音節表（聲母／韻母／聲調）：有定義 audio 欄位即啟用點播
    const chartHtml = (ph.chart && ph.chart.length)
      ? `<div class="sound-chart-grid">${ph.chart
          .map((c) => {
            const playable = c.audio !== undefined && c.audio !== null;
            return `
              <div class="sound-chip ${playable ? "interactive-tile js-audio-trigger" : ""}" ${playable ? `data-audio="${esc(c.audio)}" data-label="${esc(c.symbol + " " + c.char)}"` : ""}>
                ${playable ? `<span class="sound-chip-play js-play-icon">▶</span>` : ""}
                <span class="sound-chip-sym">${esc(c.symbol)}</span>
                <span class="sound-chip-char">${esc(c.char)}</span>
                ${c.ipa ? `<span class="sound-chip-ipa">${esc(c.ipa)}</span>` : ""}
              </div>
            `;
          })
          .join("")}</div>
         ${ph.chartFootnote ? `<p class="chart-footnote">${esc(ph.chartFootnote)}</p>` : ""}`
      : "";

    // 1. 說明（無音頻）
    const noteHtml = ph.note
      ? `<div class="sub-heading">1. 說明</div><p class="grammar-desc">${esc(ph.note)}</p>`
      : "";

    // 2. 字例：每個詞語獨立點播
    const examplesHtml = (ph.examples && ph.examples.length)
      ? `<div class="sub-heading">2. 字例</div>
         <div class="phonetic-examples-grid">${ph.examples
           .map((ex) => `
             <div class="phonetic-ex-card">
               <span class="phonetic-ex-head">${esc(ex.label)}</span>
               <div class="phonetic-ex-words">
                 ${(ex.words || [])
                   .map((w) => {
                     const playable = w.audio !== undefined && w.audio !== null;
                     return `
                       <div class="phonetic-word-row ${playable ? "interactive-tile js-audio-trigger" : ""}" ${playable ? `data-audio="${esc(w.audio)}" data-label="${esc(w.word)}"` : ""}>
                         <div class="phonetic-word-text">
                           <strong>${esc(w.word)}</strong><span class="text-pinyin pinyin-el">${esc(w.pinyin)}</span>
                         </div>
                         ${playable ? `<span class="phonetic-play-xs js-play-icon">▶</span>` : ""}
                       </div>
                     `;
                   })
                   .join("")}
               </div>
             </div>
           `)
           .join("")}</div>`
      : "";

    // 3. 對比：每組對比詞獨立點播
    const contrastsHtml = (ph.contrasts && ph.contrasts.length)
      ? `<div class="sub-heading">3. 對比</div>
         ${ph.contrasts
           .map((grp, i) => `
             <div class="contrast-group">
               <strong>(${i + 1}) ${esc(grp.title || "")}</strong>
               <div class="contrast-chips">
                 ${(grp.pairs || [])
                   .map((p) => {
                     const isObj = p && typeof p === "object";
                     const text = isObj ? p.text : p;
                     const playable = isObj && p.audio !== undefined && p.audio !== null;
                     return `
                       <span class="contrast-chip ${playable ? "interactive-tile js-audio-trigger" : ""}" ${playable ? `data-audio="${esc(p.audio)}" data-label="${esc(text)}"` : ""}>
                         ${playable ? `<span class="contrast-play-icon js-play-icon">▶</span>` : ""}
                         <span>${esc(text)}</span>
                       </span>
                     `;
                   })
                   .join("")}
               </div>
             </div>
           `)
           .join("")}`
      : "";

    // 4. 發音練習（無音頻）
    let drillsHtml = "";
    if (ph.drills) {
      const lessonWords = (ph.drills.lessonWords || []).length
        ? `<div class="grammar-subtitle">（1）課文詞語</div>
           <div class="contrast-chips" style="margin-bottom:10px;">
             ${ph.drills.lessonWords.map((w) => `<span class="contrast-chip">${esc(w.word)} <span class="text-pinyin pinyin-el">${esc(w.pinyin)}</span></span>`).join("")}
           </div>`
        : "";

      const extraItems = (ph.drills.extra || []).length
        ? `<div class="grammar-subtitle">（2）補充練習</div>
           ${ph.drills.extra
             .map((item) => `
               <div class="drill-sentence">
                 <div style="font-weight:800;">${esc(item.text)}</div>
                 ${item.pinyin ? `<div class="text-pinyin pinyin-el">${esc(item.pinyin)}</div>` : ""}
                 ${item.note ? `<div class="text-mandarin">${esc(item.note)}</div>` : ""}
               </div>
             `)
             .join("")}`
        : "";

      if (lessonWords || extraItems) {
        drillsHtml = `<div class="sub-heading">4. 發音練習</div>${lessonWords}${extraItems}`;
      }
    }

    return `
      <section class="section-card">
        <div class="section-header-row">
          <h3 class="section-title">五（一）語音講解${ph.topic ? "：" + esc(ph.topic) : ""}</h3>
          ${fullAudioBtn}
        </div>
        ${chartHtml}
        ${noteHtml}
        ${examplesHtml}
        ${contrastsHtml}
        ${drillsHtml}
      </section>
    `;
  }

  function renderListeningCard(ls) {
    if (!ls || !(ls.groups && ls.groups.length)) return "";

    const groupsHtml = ls.groups
      .map((grp) => `
        <div class="listening-group">
          ${grp.title ? `<div class="listening-group-title">${esc(grp.title)}</div>` : ""}
          ${(grp.lines || [])
            .map((line) => {
              const playable = line.audio !== undefined && line.audio !== null;
              return `
                <div class="listening-line ${playable ? "interactive-tile js-audio-trigger" : ""}" ${playable ? `data-audio="${esc(line.audio)}" data-label="${esc((line.speaker ? line.speaker + "：" : "") + line.text.slice(0, 14))}"` : ""}>
                  <div>
                    ${line.speaker ? `<span class="listening-speaker">${esc(line.speaker)}：</span>` : ""}<span>${esc(line.text)}</span>
                  </div>
                  ${playable ? `<span class="phonetic-play-xs js-play-icon">▶</span>` : ""}
                </div>
              `;
            })
            .join("")}
        </div>
      `)
      .join("");

    return `
      <section class="section-card">
        <div class="section-header-row">
          <h3 class="section-title">${esc(ls.title || "七、會話聆聽練習")}</h3>
          <button type="button" class="pill-btn accent-btn js-audio-trigger" data-audio="${esc(ls.fullAudio || "")}" data-label="會話聆聽錄音">
            <span class="js-play-icon">▶</span> 播放整節錄音
          </button>
        </div>
        ${groupsHtml}
      </section>
    `;
  }

  function renderExerciseGroups(groups) {
    if (!groups || !groups.length) {
      return `<div class="empty-slot">尚未填入練習題（data.js → exerciseGroups）</div>`;
    }

    return groups
      .map((grp, gIdx) => {
        let body = "";

        // 題型 1：注音寫詞（填字互動）
        if (grp.type === "fill-word") {
          const cards = (grp.items || [])
            .map((it, i) => {
              const accepts = JSON.stringify(it.accept && it.accept.length ? it.accept : [it.answer]);
              return `
                <div class="fill-word-item">
                  <div class="fill-word-prompt">
                    <span class="line-num">${i + 1}</span>
                    <span>${esc(it.prompt)}</span>
                  </div>
                  <input type="text" class="fill-input js-fill-word-input" placeholder="輸入對應詞語..."
                         data-answer="${esc(it.answer)}" data-accept="${esc(accepts)}" autocomplete="off" />
                  <div class="fill-feedback js-fill-feedback"></div>
                </div>
              `;
            })
            .join("");

          body = `
            <div class="fill-word-grid">${cards}</div>
            <div class="quiz-actions">
              <button type="button" class="pill-btn active js-check-fill-word">檢查答案</button>
              <button type="button" class="pill-btn accent-btn js-reveal-fill-word">顯示全部答案</button>
              <button type="button" class="pill-btn js-reset-group">清空重填</button>
            </div>
          `;
        }

        // 題型 2：逐字填寫聲母／韻母／聲調（填字互動）
        else if (grp.type === "fill-char") {
          const sentences = (grp.sentences || [])
            .map((sent) => {
              const tiles = (sent.chars || [])
                .map((ch) => `
                  <div class="char-blank-tile">
                    <span class="char-blank-hanzi">${esc(ch.char)}</span>
                    <input type="text" class="char-input js-fill-char-input" maxlength="5"
                           data-answer="${esc(ch.answer)}" data-pinyin="${esc(ch.pinyin || "")}"
                           aria-label="${esc(ch.char)}" autocomplete="off" />
                    <span class="char-ans-hint js-char-hint">${esc(ch.answer)}</span>
                  </div>
                `)
                .join("");
              return `
                <div class="char-sentence-box">
                  ${sent.label ? `<div class="grammar-desc" style="margin-bottom:8px;">${esc(sent.label)}</div>` : ""}
                  <div class="char-blank-row">${tiles}</div>
                </div>
              `;
            })
            .join("");

          body = `
            ${sentences}
            <div class="quiz-actions">
              <button type="button" class="pill-btn active js-check-fill-char">檢查答案</button>
              <button type="button" class="pill-btn accent-btn js-reveal-fill-char">顯示正確答案</button>
              <button type="button" class="pill-btn js-reset-group">清空重填</button>
            </div>
          `;
        }

        // 題型 3：辨音練習（對比條＋詞例卡，無表格）
        else if (grp.type === "contrast") {
          const pairsHtml = (grp.pairs && grp.pairs.length)
            ? `<div class="contrast-chips" style="margin-bottom:10px;">
                 ${grp.pairs.map((p) => `<span class="contrast-chip">${esc(p)}</span>`).join("")}
               </div>`
            : "";
          const itemsHtml = (grp.items && grp.items.length)
            ? `<div class="def-card-grid">${grp.items
                .map((it) => `
                  <div class="def-card">
                    <div class="def-card-head">
                      <span class="def-term">${esc(it.char)}</span>
                      <span class="text-pinyin pinyin-el">${esc(it.pinyin)}</span>
                    </div>
                    <div class="yue-char-tags" style="margin-top:4px;">
                      ${(it.words || []).map((w) => `<span class="yue-char-tag">${esc(w)}</span>`).join("")}
                    </div>
                  </div>
                `)
                .join("")}</div>`
            : "";
          body = pairsHtml + itemsHtml;
        }

        // 題型 4：選擇題
        else if (grp.type === "choice") {
          body = (grp.items || [])
            .map((ex, i) => `
              <div class="quiz-item">
                <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
                <div class="quiz-options">
                  ${(ex.options || [])
                    .map((opt) => `<button type="button" class="quiz-opt-btn" data-opt="${esc(opt)}" data-ans="${esc(ex.answer)}">${esc(opt)}</button>`)
                    .join("")}
                </div>
              </div>
            `)
            .join("");
        }

        // 題型 5：對譯練習／實況問答（翻卡查看答案或純口語題）
        else if (grp.type === "reveal") {
          body = (grp.items || [])
            .map((ex, i) => `
              <div class="quiz-item">
                <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
                ${ex.answer ? `
                  <button type="button" class="pill-btn js-reveal-btn">查看參考答案</button>
                  <div class="quiz-answer-box">參考答案：<strong>${esc(ex.answer)}</strong></div>
                ` : ""}
              </div>
            `)
            .join("");
        }

        // 題型 6：說話練習（情境對話範本）
        else if (grp.type === "speaking") {
          body = `<div class="speaking-box">${(grp.lines || [])
            .map((ln) => `
              <div>
                <span class="speaking-role ${ln.role === "乙" ? "role-b" : ""}">${esc(ln.role)}</span>
                <span>${esc(ln.text)}</span>
              </div>
            `)
            .join("")}</div>`;
        }

        return `
          <div class="exercise-group" data-group-index="${gIdx}">
            <h4 class="exercise-group-title">${esc(grp.title)}</h4>
            ${grp.instruction ? `<p class="exercise-inst">${esc(grp.instruction)}</p>` : ""}
            ${body}
          </div>
        `;
      })
      .join("");
  }

function renderTabContent(lesson) {
    const isLowerPart = lesson.part === "下編";

    // 1. 課文對話
    if (state.currentTab === "dialogue") {
      if (!lesson.dialogues || !lesson.dialogues.length) {
        return `<section class="section-card"><h3 class="section-title">一、課文</h3><div class="empty-slot">尚未填入課文（data.js → dialogues）</div></section>`;
      }
      let lineCounter = 0;
      const rows = lesson.dialogues
        .map((item) => {
          if (item.scene) return `<div class="scene-divider">${esc(item.scene)}</div>`;
          lineCounter += 1;
          return renderDialogueRow(item, lineCounter);
        })
        .join("");

      return `
        <section class="section-card">
          <div class="section-header-row">
            <h3 class="section-title">一、課文與普通話對譯</h3>
            <button type="button" class="pill-btn accent-btn js-play-all">▶ 連播課文</button>
          </div>
          <div class="dialogue-list">${rows}</div>
        </section>
      `;
    }

    // 2. 重點詞彙 & 補充語彙（支援網格詞卡與寬行句子兩種版面）
    if (state.currentTab === "vocab") {
      const core = (lesson.vocabulary && lesson.vocabulary.core) || [];
      const supp = (lesson.vocabulary && lesson.vocabulary.supplementary) || [];

      const coreHtml = core.length
        ? renderVocabGrid(core)
        : `<div class="empty-slot">尚未填入重點詞彙（data.js → vocabulary.core）</div>`;

      let suppHtml = `<div class="empty-slot">尚未填入補充語彙（data.js → vocabulary.supplementary）</div>`;
      if (supp.length) {
        suppHtml = Array.isArray(supp[0].items)
          ? supp
              .map((group) => {
                const itemsHtml = group.layout === "sentences"
                  ? `<div class="dialogue-list">${(group.items || []).map((it, i) => renderDialogueRow(it, i + 1)).join("")}</div>`
                  : renderVocabGrid(group.items || []);
                return `
                  <div class="vocab-group">
                    ${group.category ? `<div class="vocab-group-tag">${esc(group.category)}</div>` : ""}
                    ${itemsHtml}
                  </div>
                `;
              })
              .join("")
          : renderVocabGrid(supp);
      }

      return `
        <section class="section-card">
          <h3 class="section-title">二、重點詞彙</h3>
          ${coreHtml}
        </section>
        <section class="section-card">
          <h3 class="section-title">三、補充語彙</h3>
          ${suppHtml}
        </section>
      `;
    }

    // 3. 重點理解 + 語音講解（下編自動隱藏） + 語法／特有詞講解
    if (state.currentTab === "grammar") {
      const kpHtml = (lesson.keyPoints && lesson.keyPoints.length)
        ? renderExplanationBlocks(lesson.keyPoints)
        : `<div class="empty-slot">尚未填入重點理解（data.js → keyPoints）</div>`;

      const grHtml = (lesson.grammar && lesson.grammar.length)
        ? renderExplanationBlocks(lesson.grammar)
        : `<div class="empty-slot">尚未填入語法講解（data.js → grammar）</div>`;

      const grHeading = isLowerPart ? "五（一）特有詞講解" : "五（二）語法講解";

      return `
        <section class="section-card">
          <h3 class="section-title">四、重點理解</h3>
          ${kpHtml}
        </section>
        ${renderPhoneticsCard(lesson.phonetics)}
        <section class="section-card">
          <h3 class="section-title">${grHeading}</h3>
          ${grHtml}
        </section>
      `;
    }

    // 4. 粵語趣談 & 傳意項目介紹（無傳意項目時自動隱藏）
    if (state.currentTab === "culture") {
      const cn = lesson.cultureNote || {};
      const cultureCards = cn.cards && cn.cards.length ? renderDefCards(cn.cards) : "";
      const cultureHtml = (cn.content || cultureCards)
        ? `<div class="culture-box">
             ${cn.title ? `<h4 class="culture-title">💡 ${esc(cn.title)}</h4>` : ""}
             ${cn.content ? `<p class="culture-content">${esc(cn.content)}</p>` : ""}
             ${cultureCards}
           </div>`
        : `<div class="empty-slot">尚未填入粵語趣談（data.js → cultureNote）</div>`;

      const comm = lesson.communicative || {};
      const hasComm = Boolean(comm.items && comm.items.length);
      const commSection = hasComm
        ? `<section class="section-card">
             <h3 class="section-title">六、傳意項目介紹${comm.topic ? "：" + esc(comm.topic) : ""}</h3>
             <div class="dialogue-list">
               ${comm.items
                 .map((c) => `
                   <div class="comm-card">
                     <div class="text-cantonese" style="font-size:16px;">${esc(c.phrase)}</div>
                     <div class="text-mandarin">${esc(c.example)}</div>
                     ${c.pinyin ? `<div class="text-pinyin pinyin-el">${esc(c.pinyin)}</div>` : ""}
                   </div>
                 `)
                 .join("")}
             </div>
           </section>`
        : "";

      const cultureHeading = isLowerPart ? "五（二）粵語趣談" : "五（三）粵語趣談";

      return `
        <section class="section-card">
          <h3 class="section-title">${cultureHeading}</h3>
          ${cultureHtml}
        </section>
        ${commSection}
      `;
    }

    // 5. 練習／會話聆聽 + 粵字辨認 + 短文朗讀（下編依原書順序：聆聽 → 朗讀 → 討論）
    if (state.currentTab === "practice") {
      const rd = lesson.reading || {};
      const rdTitle = rd.title || "短文朗讀";
      const rdHeading = /^[一二三四五六七八九十]+、/.test(rdTitle) ? rdTitle : `八、${rdTitle}`;
      const paras = (rd.paragraphs || [])
        .map((p) => `
          <div class="reading-para interactive-tile js-audio-trigger" data-audio="${esc(p.audio || rd.fullAudio || "")}" data-label="${esc(rdTitle)}">
            <span class="js-play-icon reading-play-icon">▶</span>${esc(p.text)}
          </div>
        `)
        .join("");

      const readingSection = `
        <section class="section-card">
          <div class="section-header-row">
            <h3 class="section-title">${esc(rdHeading)}</h3>
            <button type="button" class="pill-btn accent-btn js-audio-trigger" data-audio="${esc(rd.fullAudio || "")}" data-label="${esc(rdTitle + "全文")}">
              <span class="js-play-icon">▶</span> 播放全文錄音
            </button>
          </div>
          ${paras || `<div class="empty-slot">尚未填入短文朗讀（data.js → reading.paragraphs）</div>`}
        </section>
      `;

      // 下編專用版面：七、會話聆聽練習 → 八、短文朗讀 → 九、討論
      if (isLowerPart) {
        const discussionGroups = (lesson.exerciseGroups || []).map((g) => ({
          ...g,
          title: g.title === "九、討論" ? "" : g.title
        }));
        const discussionSection = discussionGroups.length
          ? `<section class="section-card">
               <h3 class="section-title">九、討論</h3>
               ${renderExerciseGroups(discussionGroups)}
             </section>`
          : "";

        return `
          ${renderListeningCard(lesson.listening)}
          ${readingSection}
          ${discussionSection}
        `;
      }

      // 上編／中編維持原順序：六／七、練習 → 七、粵字辨認 → 八、短文朗讀
      const yueChars = lesson.cantoneseChars || [];
      const yueCharSection = yueChars.length
        ? `<section class="section-card">
             <h3 class="section-title">七、粵字辨認</h3>
             <div class="yue-char-grid">
               ${yueChars
                 .map((yc) => `
                   <div class="yue-char-card">
                     <div class="yue-char-head">
                       <span class="yue-char-big">${esc(yc.char)}</span>
                       <span class="text-pinyin pinyin-el">${esc(yc.pinyin)}</span>
                     </div>
                     <div class="yue-char-tags">
                       ${(yc.examples || []).map((ex) => `<span class="yue-char-tag">${esc(ex)}</span>`).join("")}
                     </div>
                   </div>
                 `)
                 .join("")}
             </div>
           </section>`
        : "";

      return `
        <section class="section-card">
          <h3 class="section-title">六／七、練習</h3>
          ${renderExerciseGroups(lesson.exerciseGroups)}
        </section>
        ${yueCharSection}
        ${readingSection}
      `;
    }

    return "";
  }

  function renderFooterNav(currentIndex) {
    const prevLesson = currentIndex > 0 ? data.lessons[currentIndex - 1] : null;
    const nextLesson = currentIndex < data.lessons.length - 1 ? data.lessons[currentIndex + 1] : null;

    return `
      <div class="lesson-footer-nav">
        <button type="button" class="pill-btn js-lesson-jump" data-lesson-id="${prevLesson ? prevLesson.id : ""}" ${prevLesson ? "" : "disabled"}>
          ← ${prevLesson ? esc(prevLesson.title) : "已到第一課"}
        </button>
        <button type="button" class="pill-btn accent-btn js-lesson-jump" data-lesson-id="${nextLesson ? nextLesson.id : ""}" ${nextLesson ? "" : "disabled"}>
          ${nextLesson ? esc(nextLesson.title) : "已是最後一課"} →
        </button>
      </div>
    `;
  }

  function renderLesson() {
    const currentIndex = Math.max(0, data.lessons.findIndex((l) => l.id === state.currentLessonId));
    const lesson = data.lessons[currentIndex];

    const tabsHtml = `
      <div class="tabs-bar">
        ${TABS.map((t) => `
          <button type="button" class="tab-btn ${state.currentTab === t.key ? "active" : ""}" data-tab="${t.key}">
            <span class="tab-icon">${t.icon}</span>
            <span class="tab-label">${t.label}</span>
          </button>
        `).join("")}
      </div>
    `;

    els.lessonContainer.innerHTML =
      renderLessonHeader(lesson) +
      tabsHtml +
      renderTabContent(lesson) +
      renderFooterNav(currentIndex);
  }

  function switchLesson(lessonId) {
    if (!lessonId || lessonId === state.currentLessonId) {
      closeSidebar();
      return;
    }
    stopAudio();
    state.currentLessonId = lessonId;
    state.currentTab = "dialogue";
    savePrefs();
    renderNav();
    renderLesson();
    closeSidebar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== 填字練習批改邏輯 ====================
  function handleCheckFillWord(groupEl) {
    const inputs = groupEl.querySelectorAll(".js-fill-word-input");
    let rightCount = 0;
    inputs.forEach((inp) => {
      const val = inp.value.trim();
      let accepts = [];
      try { accepts = JSON.parse(inp.dataset.accept || "[]"); } catch { accepts = [inp.dataset.answer]; }
      const fb = inp.nextElementSibling;
      inp.classList.remove("is-correct", "is-wrong");

      if (!val) {
        fb.textContent = "未填寫";
        fb.className = "fill-feedback err";
        inp.classList.add("is-wrong");
        return;
      }

      if (accepts.includes(val)) {
        rightCount += 1;
        inp.classList.add("is-correct");
        fb.textContent = "✓ 正確";
        fb.className = "fill-feedback ok";
      } else {
        inp.classList.add("is-wrong");
        fb.textContent = "✗ 正確答案：" + inp.dataset.answer;
        fb.className = "fill-feedback err";
      }
    });
    showToast(`批改完成：答對 ${rightCount} / ${inputs.length} 題`);
  }

  function handleRevealFillWord(groupEl) {
    groupEl.querySelectorAll(".js-fill-word-input").forEach((inp) => {
      inp.value = inp.dataset.answer;
      inp.classList.remove("is-wrong");
      inp.classList.add("is-correct");
      const fb = inp.nextElementSibling;
      fb.textContent = "參考答案";
      fb.className = "fill-feedback ok";
    });
  }

  function handleCheckFillChar(groupEl) {
    const inputs = groupEl.querySelectorAll(".js-fill-char-input");
    let rightCount = 0;
    inputs.forEach((inp) => {
      const val = inp.value.trim().toLowerCase();
      const ans = (inp.dataset.answer || "").trim().toLowerCase();
      const hint = inp.nextElementSibling;
      inp.classList.remove("is-correct", "is-wrong");

      if (val && val === ans) {
        rightCount += 1;
        inp.classList.add("is-correct");
        hint.textContent = inp.dataset.pinyin || ans;
        hint.classList.add("show");
      } else {
        inp.classList.add("is-wrong");
        hint.textContent = ans;
        hint.classList.add("show");
      }
    });
    showToast(`批改完成：答對 ${rightCount} / ${inputs.length} 字`);
  }

  function handleRevealFillChar(groupEl) {
    groupEl.querySelectorAll(".js-fill-char-input").forEach((inp) => {
      inp.value = inp.dataset.answer;
      inp.classList.remove("is-wrong");
      inp.classList.add("is-correct");
      const hint = inp.nextElementSibling;
      hint.textContent = inp.dataset.pinyin || inp.dataset.answer;
      hint.classList.add("show");
    });
  }

  function handleResetGroup(groupEl) {
    groupEl.querySelectorAll("input").forEach((inp) => {
      inp.value = "";
      inp.classList.remove("is-correct", "is-wrong");
    });
    groupEl.querySelectorAll(".js-fill-feedback").forEach((fb) => {
      fb.textContent = "";
      fb.className = "fill-feedback js-fill-feedback";
    });
    groupEl.querySelectorAll(".js-char-hint").forEach((h) => {
      h.classList.remove("show");
    });
  }

  // ==================== 頂部按鈕與事件委託 ====================
  function syncTopbarUI() {
    document.body.classList.toggle("hide-pinyin", !state.showPinyin);
    els.togglePinyinBtn.classList.toggle("active", state.showPinyin);
    els.togglePinyinBtn.textContent = state.showPinyin ? "拼音：開" : "拼音：關";

    document.body.classList.toggle("hide-mandarin", !state.showMandarin);
    els.toggleMandarinBtn.classList.toggle("active", state.showMandarin);
    els.toggleMandarinBtn.textContent = state.showMandarin ? "對譯：開" : "對譯：關";

    els.speedToggleBtn.textContent = `語速 ${state.playbackRate === 1 ? "1.0" : "0.75"}x`;
  }

  function openSidebar() {
    els.sidebar.classList.add("open");
    els.sidebarOverlay.classList.add("show");
  }

  function closeSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarOverlay.classList.remove("show");
  }

  els.lessonNav.addEventListener("click", (e) => {
    const btn = e.target.closest(".nav-item");
    if (btn) switchLesson(Number(btn.dataset.lessonId));
  });

  els.lessonContainer.addEventListener("click", (e) => {
    const tabBtn = e.target.closest(".tab-btn");
    if (tabBtn) {
      stopAudio();
      state.currentTab = tabBtn.dataset.tab;
      renderLesson();
      return;
    }

    const playAllBtn = e.target.closest(".js-play-all");
    if (playAllBtn) {
      startPlayAll(playAllBtn);
      return;
    }

    const audioTrigger = e.target.closest(".js-audio-trigger");
    if (audioTrigger) {
      playSegment(audioTrigger.dataset.audio, audioTrigger, audioTrigger.dataset.label, false);
      return;
    }

    const checkWordBtn = e.target.closest(".js-check-fill-word");
    if (checkWordBtn) {
      handleCheckFillWord(checkWordBtn.closest(".exercise-group"));
      return;
    }

    const revealWordBtn = e.target.closest(".js-reveal-fill-word");
    if (revealWordBtn) {
      handleRevealFillWord(revealWordBtn.closest(".exercise-group"));
      return;
    }

    const checkCharBtn = e.target.closest(".js-check-fill-char");
    if (checkCharBtn) {
      handleCheckFillChar(checkCharBtn.closest(".exercise-group"));
      return;
    }

    const revealCharBtn = e.target.closest(".js-reveal-fill-char");
    if (revealCharBtn) {
      handleRevealFillChar(revealCharBtn.closest(".exercise-group"));
      return;
    }

    const resetBtn = e.target.closest(".js-reset-group");
    if (resetBtn) {
      handleResetGroup(resetBtn.closest(".exercise-group"));
      return;
    }

    const optBtn = e.target.closest(".quiz-opt-btn");
    if (optBtn) {
      const siblings = optBtn.parentElement.querySelectorAll(".quiz-opt-btn");
      siblings.forEach((b) => b.classList.remove("correct", "wrong"));
      if (optBtn.dataset.opt === optBtn.dataset.ans) {
        optBtn.classList.add("correct");
        showToast("答啱喇！正確 ✅");
      } else {
        optBtn.classList.add("wrong");
        showToast("唔係呢個喎，再試下！");
      }
      return;
    }

    const revealBtn = e.target.closest(".js-reveal-btn");
    if (revealBtn) {
      const ansBox = revealBtn.nextElementSibling;
      const isShown = ansBox.classList.toggle("show");
      revealBtn.textContent = isShown ? "隱藏參考答案" : "查看參考答案";
      return;
    }

    const jumpBtn = e.target.closest(".js-lesson-jump");
    if (jumpBtn && !jumpBtn.disabled && jumpBtn.dataset.lessonId) {
      switchLesson(Number(jumpBtn.dataset.lessonId));
    }
  });

  els.togglePinyinBtn.addEventListener("click", () => {
    state.showPinyin = !state.showPinyin;
    syncTopbarUI();
    savePrefs();
  });

  els.toggleMandarinBtn.addEventListener("click", () => {
    state.showMandarin = !state.showMandarin;
    syncTopbarUI();
    savePrefs();
  });

  els.speedToggleBtn.addEventListener("click", () => {
    state.playbackRate = state.playbackRate === 1.0 ? 0.75 : 1.0;
    audio.playbackRate = state.playbackRate;
    syncTopbarUI();
    savePrefs();
    showToast(`已切換為 ${state.playbackRate} 倍速播放`);
  });

  els.miniStopBtn.addEventListener("click", stopAudio);
  els.menuToggleBtn.addEventListener("click", openSidebar);
  els.closeSidebarBtn.addEventListener("click", closeSidebar);
  els.sidebarOverlay.addEventListener("click", closeSidebar);

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (els.sidebar.classList.contains("open")) closeSidebar();
    else if (!audio.paused) stopAudio();
  });

  els.bookTitle.textContent = data.bookTitle || "粵語互動教程";
  els.bookSubtitle.textContent = data.bookSubtitle || "";
  syncTopbarUI();
  renderNav();
  renderLesson();
})();