(function () {
  const data = window.TEXTBOOK_DATA;
  if (!data || !Array.isArray(data.lessons) || !data.lessons.length) return;

  const STORAGE_KEY = "jyut_textbook_prefs_v1";
  const PARTS = ["上編", "中編", "下編"];
  const TABS = [
    { key: "dialogue", icon: "💬", label: "課文對話" },
    { key: "vocab", icon: "🗂️", label: "詞彙卡片" },
    { key: "grammar", icon: "📘", label: "語音語法" },
    { key: "culture", icon: "🍵", label: "趣談傳意" },
    { key: "practice", icon: "✏️", label: "練習朗讀" }
  ];

  // 本地偏好讀寫（兼容 file:// 與無痕模式）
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
      // 忽略無痕模式或受限環境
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

  // 全站共用單一 Audio 實例，避免同檔重複下載與手機端卡頓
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

  // 解析 "00:04:15"、"04:15" 或純秒數 "255"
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
      if (next.el) {
        next.el.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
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
      showToast("尚未配置此句音頻（可在 data.js 的 audio 欄位填入 MP3 路徑）");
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

  audio.addEventListener("ended", () => {
    finishCurrentSegment();
  });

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
      .map((row) => ({
        src: row.dataset.audio,
        el: row,
        label: row.dataset.label
      }));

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

  function renderTabContent(lesson) {
    if (state.currentTab === "dialogue") {
      if (!lesson.dialogues || !lesson.dialogues.length) {
        return `<section class="section-card"><h3 class="section-title">課文對話</h3><div class="empty-slot">尚未填入課文（data.js → dialogues）</div></section>`;
      }
      const rows = lesson.dialogues
        .map((item, idx) => `
          <div class="dialogue-row interactive-tile js-audio-trigger" data-audio="${esc(item.audio || "")}" data-label="${esc(item.cantonese)}">
            <div class="audio-circle js-play-icon">▶</div>
            <div class="dialogue-content">
              <div class="dialogue-top-line">
                <span class="line-num">${String(idx + 1).padStart(2, "0")}</span>
                <div class="text-cantonese">${esc(item.cantonese)}</div>
              </div>
              ${item.pinyin ? `<div class="text-pinyin pinyin-el">${esc(item.pinyin)}</div>` : ""}
              ${item.mandarin ? `<div class="text-mandarin mandarin-el">${esc(item.mandarin)}</div>` : ""}
            </div>
          </div>
        `)
        .join("");

      return `
        <section class="section-card">
          <div class="section-header-row">
            <h3 class="section-title">課文與普通話對譯</h3>
            <button type="button" class="pill-btn accent-btn js-play-all">▶ 連播課文</button>
          </div>
          <div class="dialogue-list">${rows}</div>
        </section>
      `;
    }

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
              .map((group) => `
                <div class="vocab-group">
                  ${group.category ? `<div class="vocab-group-tag">${esc(group.category)}</div>` : ""}
                  ${renderVocabGrid(group.items || [])}
                </div>
              `)
              .join("")
          : renderVocabGrid(supp);
      }

      return `
        <section class="section-card">
          <h3 class="section-title">重點詞彙</h3>
          ${coreHtml}
        </section>
        <section class="section-card">
          <h3 class="section-title">補充語彙</h3>
          ${suppHtml}
        </section>
      `;
    }

    if (state.currentTab === "grammar") {
      const ph = lesson.phonetics || {};
      const phItems = (ph.items || [])
        .map((it) => `
          <div class="vocab-card interactive-tile js-audio-trigger" data-audio="${esc(it.audio || "")}" data-label="${esc(it.example)}">
            <div class="vocab-top">
              <strong>${esc(it.label || "例詞")}</strong>
              <span class="vocab-play-mini js-play-icon">▶</span>
            </div>
            <div class="vocab-word phonetic-example">${esc(it.example)}</div>
            ${it.pinyin ? `<div class="text-pinyin pinyin-el">${esc(it.pinyin)}</div>` : ""}
          </div>
        `)
        .join("");

      const grammarHtml = (lesson.grammar || [])
        .map((g) => `
          <div class="grammar-block">
            <h4>${esc(g.title)}</h4>
            ${g.explanation ? `<p class="grammar-desc">${esc(g.explanation)}</p>` : ""}
            ${(g.pairs || [])
              .map((p) => `
                <div class="compare-pair">
                  <div class="compare-col"><span class="compare-tag tag-yue">粵</span><strong>${esc(p.cantonese)}</strong></div>
                  <div class="compare-col mandarin-el"><span class="compare-tag tag-pth">普</span><span>${esc(p.mandarin)}</span></div>
                </div>
              `)
              .join("")}
          </div>
        `)
        .join("");

      return `
        <section class="section-card">
          <h3 class="section-title">語音講解${ph.topic ? "：" + esc(ph.topic) : ""}</h3>
          ${ph.note ? `<p class="grammar-desc">${esc(ph.note)}</p>` : ""}
          ${phItems ? `<div class="vocab-grid">${phItems}</div>` : `<div class="empty-slot">尚未填入語音講解（data.js → phonetics）</div>`}
        </section>
        <section class="section-card">
          <h3 class="section-title">重點理解與語法對比</h3>
          ${grammarHtml || `<div class="empty-slot">尚未填入語法點（data.js → grammar）</div>`}
        </section>
      `;
    }

    if (state.currentTab === "culture") {
      const comm = lesson.communicative || {};
      const commHtml = (comm.items || [])
        .map((c) => `
          <div class="dialogue-row interactive-tile js-audio-trigger" data-audio="${esc(c.audio || "")}" data-label="${esc(c.phrase)}">
            <div class="audio-circle js-play-icon">▶</div>
            <div class="dialogue-content">
              <div class="text-cantonese comm-phrase">${esc(c.phrase)}</div>
              <div class="text-mandarin">${esc(c.example)}</div>
              ${c.pinyin ? `<div class="text-pinyin pinyin-el">${esc(c.pinyin)}</div>` : ""}
            </div>
          </div>
        `)
        .join("");

      const cn = lesson.cultureNote || {};
      const cultureHtml = cn.content
        ? `<div class="culture-box">
             <h4 class="culture-title">💡 ${esc(cn.title || "香港文化與詞彙小知識")}</h4>
             <p class="culture-content">${esc(cn.content)}</p>
           </div>`
        : `<div class="empty-slot">尚未填入粵語趣談（data.js → cultureNote）</div>`;

      return `
        <section class="section-card">
          <h3 class="section-title">粵語趣談</h3>
          ${cultureHtml}
        </section>
        <section class="section-card">
          <h3 class="section-title">傳意項目介紹${comm.topic ? "：" + esc(comm.topic) : ""}</h3>
          ${commHtml ? `<div class="dialogue-list">${commHtml}</div>` : `<div class="empty-slot">本課無傳意項目，或尚未填入（data.js → communicative）</div>`}
        </section>
      `;
    }

    if (state.currentTab === "practice") {
      const exHtml = (lesson.exercises || [])
        .map((ex, i) => {
          if (ex.type === "choice") {
            const opts = (ex.options || [])
              .map((opt) => `<button type="button" class="quiz-opt-btn" data-opt="${esc(opt)}" data-ans="${esc(ex.answer)}">${esc(opt)}</button>`)
              .join("");
            const audioBtn = ex.audio
              ? `<button type="button" class="pill-btn quiz-audio-btn js-audio-trigger" data-audio="${esc(ex.audio)}" data-label="聽力練習第 ${i + 1} 題"><span class="js-play-icon">▶</span> 播放聽力題</button>`
              : "";
            return `
              <div class="quiz-item">
                <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
                ${audioBtn}
                <div class="quiz-options">${opts}</div>
              </div>
            `;
          }
          return `
            <div class="quiz-item">
              <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
              <button type="button" class="pill-btn js-reveal-btn">查看參考答案</button>
              <div class="quiz-answer-box">參考答案：<strong>${esc(ex.answer)}</strong></div>
            </div>
          `;
        })
        .join("");

      const rd = lesson.reading || {};
      const paras = (rd.paragraphs || [])
        .map((p) => `
          <div class="reading-para interactive-tile js-audio-trigger" data-audio="${esc(p.audio || rd.fullAudio || "")}" data-label="${esc(rd.title || "短文朗讀")}">
            <span class="js-play-icon reading-play-icon">▶</span>${esc(p.text)}
          </div>
        `)
        .join("");

      return `
        <section class="section-card">
          <h3 class="section-title">互動練習</h3>
          ${exHtml || `<div class="empty-slot">尚未填入練習題（data.js → exercises）</div>`}
        </section>
        <section class="section-card">
          <div class="section-header-row">
            <h3 class="section-title">${esc(rd.title || "短文朗讀")}</h3>
            <button type="button" class="pill-btn accent-btn js-audio-trigger" data-audio="${esc(rd.fullAudio || "")}" data-label="${esc(rd.title || "短文朗讀全文")}">
              <span class="js-play-icon">▶</span> 播放全文錄音
            </button>
          </div>
          ${paras || `<div class="empty-slot">尚未填入短文朗讀（data.js → reading.paragraphs）</div>`}
        </section>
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

  // ==================== 頂部按鈕與抽屜控制 ====================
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

  // ==================== 統一事件委託 ====================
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
    if (els.sidebar.classList.contains("open")) {
      closeSidebar();
    } else if (!audio.paused) {
      stopAudio();
    }
  });

  // 初始化
  els.bookTitle.textContent = data.bookTitle || "粵語互動教程";
  els.bookSubtitle.textContent = data.bookSubtitle || "";
  syncTopbarUI();
  renderNav();
  renderLesson();
})();