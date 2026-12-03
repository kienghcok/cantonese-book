(function () {
  const data = window.TEXTBOOK_DATA;
  if (!data || !data.lessons || !data.lessons.length) return;

  // 狀態管理
  const state = {
    currentLessonId: data.lessons[0].id,
    currentTab: "dialogue", // dialogue | vocab | grammar | culture | practice
    showPinyin: true,
    showMandarin: true,
    playbackRate: 1.0,
    currentAudio: null,
    currentPlayingEl: null,
    toastTimer: null
  };

  // DOM 節點
  const els = {
    bookTitle: document.getElementById("bookTitle"),
    bookSubtitle: document.getElementById("bookSubtitle"),
    lessonNav: document.getElementById("lessonNav"),
    lessonContainer: document.getElementById("lessonContainer"),
    currentPartBadge: document.getElementById("currentPartBadge"),
    togglePinyinBtn: document.getElementById("togglePinyinBtn"),
    toggleMandarinBtn: document.getElementById("toggleMandarinBtn"),
    speedToggleBtn: document.getElementById("speedToggleBtn"),
    sidebar: document.getElementById("sidebar"),
    sidebarOverlay: document.getElementById("sidebarOverlay"),
    menuToggleBtn: document.getElementById("menuToggleBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    toast: document.getElementById("toast")
  };

  // 工具函數：防 XSS 轉義
  function esc(str) {
    if (!str) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // 顯示輕量提示氣泡
  function showToast(msg) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2400);
  }

  // 停止當前音頻
  function stopAudio() {
    if (state.currentAudio) {
      state.currentAudio.pause();
      state.currentAudio.currentTime = 0;
      state.currentAudio = null;
    }
    if (state.currentPlayingEl) {
      state.currentPlayingEl.classList.remove("is-playing");
      state.currentPlayingEl = null;
    }
  }

  // 點擊文字播放對應音頻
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

  // 點擊文字播放對應音頻（相容 "路徑.mp3" 與 "路徑.mp3|00:04:15|00:04:40"）
  function playAudio(src, targetEl) {
    if (state.currentPlayingEl === targetEl && state.currentAudio) {
      stopAudio();
      return;
    }

    stopAudio();

    if (!src) {
      showToast("尚未配置此句音頻（可在 data.js 的 audio 欄位填入 MP3 路徑）");
      return;
    }

    const [filePath, startStr, endStr] = src.split("|");
    const parsedStart = parseTimeToSeconds(startStr);
    const startTime = parsedStart !== null ? parsedStart : 0;
    const endTime = parseTimeToSeconds(endStr);

    const audio = new Audio(filePath.trim());
    audio.playbackRate = state.playbackRate;
    state.currentAudio = audio;
    state.currentPlayingEl = targetEl;
    if (targetEl) targetEl.classList.add("is-playing");

    if (startTime > 0) {
      audio.muted = true; // 跳轉至指定秒數前暫時靜音，避免開頭雜音
      audio.addEventListener("loadedmetadata", () => {
        if (state.currentAudio !== audio) return;
        audio.currentTime = startTime;
        audio.muted = false;
      }, { once: true });
    }

    if (endTime !== null) {
      audio.addEventListener("timeupdate", () => {
        if (!audio.seeking && audio.currentTime >= endTime) {
          stopAudio();
        }
      });
    }

    audio.play().catch(() => {
      stopAudio();
      showToast("找不到音頻文件：" + filePath);
    });

    audio.addEventListener("ended", stopAudio);
    audio.addEventListener("error", () => {
      stopAudio();
      showToast("音頻載入失敗，請確認路徑：" + filePath);
    });
  }

  // 渲染左側分編目錄
  function renderNav() {
    const parts = ["上編", "中編", "下編"];
    let html = "";

    parts.forEach((partName) => {
      const partLessons = data.lessons.filter((l) => l.part === partName);
      if (!partLessons.length) return;

      html += `<div class="nav-group-title">${esc(partName)}</div>`;
      partLessons.forEach((lesson) => {
        const isActive = lesson.id === state.currentLessonId ? "active" : "";
        const paddedId = String(lesson.id).padStart(2, "0");
        html += `
          <button class="nav-item ${isActive}" data-lesson-id="${lesson.id}">
            <span class="nav-num">${paddedId}</span>
            <span>${esc(lesson.title || "未命名課程")}</span>
          </button>
        `;
      });
    });

    els.lessonNav.innerHTML = html;

    els.lessonNav.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAudio();
        state.currentLessonId = Number(btn.dataset.lessonId);
        state.currentTab = "dialogue";
        renderNav();
        renderLesson();
        closeSidebar();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  // 渲染封面卡片（含預留課本插圖位置）
  function renderCover(lesson) {
    const paddedId = String(lesson.id).padStart(2, "0");
    const lead = lesson.leadSentence || {};
    const hasLead = lead.cantonese || lead.pinyin || lead.mandarin;

    const illustrationHtml = lesson.coverImage
      ? `<div class="cover-illustration-box has-image">
           <img src="${esc(lesson.coverImage)}" alt="第 ${paddedId} 課插圖"
                onerror="this.parentElement.classList.remove('has-image'); this.parentElement.innerHTML='<div class=placeholder-icon>🖼️</div><div class=placeholder-text>圖片路徑未找到</div><div class=placeholder-hint>${esc(lesson.coverImage)}</div>';" />
         </div>`
      : `<div class="cover-illustration-box">
           <div class="placeholder-icon">🎨</div>
           <div class="placeholder-text">預留課本插圖位置</div>
           <div class="placeholder-hint">在 data.js 的 coverImage 填入圖片路徑<br/>如：images/lesson-${paddedId}.png</div>
         </div>`;

    const leadHtml = hasLead
      ? `<div class="lead-bubble js-audio-trigger" data-audio="${esc(lead.audio || "")}">
           <div class="lead-cantonese">
             <span>🔊</span>
             <span>${esc(lead.cantonese)}</span>
           </div>
           ${lead.pinyin ? `<div class="lead-pinyin pinyin-el">${esc(lead.pinyin)}</div>` : ""}
           ${lead.mandarin ? `<div class="lead-mandarin mandarin-el">${esc(lead.mandarin)}</div>` : ""}
         </div>`
      : `<div class="lead-bubble js-audio-trigger" data-audio="">
           <div class="lead-cantonese"><span>🔊</span><span>（預留本課扉頁引句）</span></div>
           <div class="lead-pinyin pinyin-el">點擊即可播放引句音頻</div>
         </div>`;

    return `
      <section class="cover-card">
        <div class="cover-info">
          <span class="cover-meta">${esc(lesson.part)} · 第 ${paddedId} 課</span>
          <h2 class="cover-title">${esc(lesson.title)}</h2>
          <div class="cover-pinyin pinyin-el">${esc(lesson.pinyinTitle || "")}</div>
          ${leadHtml}
        </div>
        ${illustrationHtml}
      </section>
    `;
  }

  // 渲染各分頁內容
  function renderTabContent(lesson) {
    // 1. 課文與對譯
    if (state.currentTab === "dialogue") {
      if (!lesson.dialogues || !lesson.dialogues.length) {
        return `<div class="section-card"><div class="section-title">課文對話</div><div class="empty-slot">尚未填入課文，請在 data.js 的 dialogues 陣列中加入句子與音頻。</div></div>`;
      }
      const rows = lesson.dialogues
        .map((item, idx) => `
          <div class="dialogue-row js-audio-trigger" data-audio="${esc(item.audio || "")}">
            <div class="audio-circle">▶</div>
            <div class="dialogue-content">
              <div class="text-cantonese"><span class="line-num">(${idx + 1})</span>${esc(item.cantonese)}</div>
              ${item.pinyin ? `<div class="text-pinyin pinyin-el">${esc(item.pinyin)}</div>` : ""}
              ${item.mandarin ? `<div class="text-mandarin mandarin-el">${esc(item.mandarin)}</div>` : ""}
            </div>
          </div>
        `)
        .join("");

      return `
        <section class="section-card">
          <h3 class="section-title">課文與普通話對譯（點擊句子發音）</h3>
          <div class="dialogue-list">${rows}</div>
        </section>
      `;
    }

    // 2. 重點與補充詞彙
// 2. 重點與補充詞彙
    if (state.currentTab === "vocab") {
      const core = (lesson.vocabulary && lesson.vocabulary.core) || [];
      const supp = (lesson.vocabulary && lesson.vocabulary.supplementary) || [];

      const renderGrid = (list) => `<div class="vocab-grid">${list
        .map((v) => `
          <div class="vocab-card js-audio-trigger" data-audio="${esc(v.audio || "")}">
            <div class="vocab-top">
              <span class="vocab-word">${esc(v.word)}</span>
              <span class="audio-circle" style="width:30px;height:30px;font-size:12px;">▶</span>
            </div>
            <div class="text-pinyin pinyin-el">${esc(v.pinyin)}</div>
            ${v.meaning ? `<div class="text-mandarin mandarin-el">${esc(v.meaning)}</div>` : ""}
          </div>
        `)
        .join("")}</div>`;

      const renderCore = (list) => {
        if (!list.length) return `<div class="empty-slot">尚未填入重點詞彙（data.js → vocabulary.core）</div>`;
        return renderGrid(list);
      };

      const renderSupplementary = (list) => {
        if (!list.length) return `<div class="empty-slot">尚未填入補充語彙（data.js → vocabulary.supplementary）</div>`;
        // 若陣列元素包含 items，則按分類標籤分組渲染
        if (list[0] && Array.isArray(list[0].items)) {
          return list
            .map((group) => `
              <div class="vocab-group">
                ${group.category ? `<div class="vocab-group-tag">${esc(group.category)}</div>` : ""}
                ${renderGrid(group.items || [])}
              </div>
            `)
            .join("");
        }
        // 向下相容未分類的平鋪陣列
        return renderGrid(list);
      };

      return `
        <section class="section-card">
          <h3 class="section-title">重點詞彙</h3>
          ${renderCore(core)}
        </section>
        <section class="section-card">
          <h3 class="section-title">補充語彙</h3>
          ${renderSupplementary(supp)}
        </section>
      `;
    }

    // 3. 語音與語法
    if (state.currentTab === "grammar") {
      const ph = lesson.phonetics || {};
      const phItems = (ph.items || [])
        .map((it) => `
          <div class="vocab-card js-audio-trigger" data-audio="${esc(it.audio || "")}">
            <div class="vocab-top">
              <strong>${esc(it.label || "例詞")}</strong>
              <span>🔊</span>
            </div>
            <div class="vocab-word" style="font-size:17px;margin-top:4px;">${esc(it.example)}</div>
            <div class="text-pinyin pinyin-el">${esc(it.pinyin)}</div>
          </div>
        `)
        .join("");

      const grammarHtml = (lesson.grammar || [])
        .map((g) => `
          <div class="grammar-block">
            <h4>${esc(g.title)}</h4>
            <p class="grammar-desc">${esc(g.explanation)}</p>
            ${(g.pairs || [])
              .map((p) => `
                <div class="compare-pair js-audio-trigger" data-audio="${esc(p.audio || "")}">
                  <div><span class="compare-tag tag-yue">粵</span><strong>${esc(p.cantonese)}</strong></div>
                  <div class="mandarin-el"><span class="compare-tag tag-pth">普</span>${esc(p.mandarin)}</div>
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

    // 4. 傳意與趣談
    if (state.currentTab === "culture") {
      const comm = lesson.communicative || {};
      const commHtml = (comm.items || [])
        .map((c) => `
          <div class="dialogue-row js-audio-trigger" data-audio="${esc(c.audio || "")}">
            <div class="audio-circle">▶</div>
            <div class="dialogue-content">
              <div class="text-cantonese" style="font-size:16px;">${esc(c.phrase)}</div>
              <div class="text-mandarin">${esc(c.example)}</div>
              ${c.pinyin ? `<div class="text-pinyin pinyin-el">${esc(c.pinyin)}</div>` : ""}
            </div>
          </div>
        `)
        .join("");

      const cn = lesson.cultureNote || {};
      const cultureHtml = cn.content
        ? `<div class="culture-box">
             <h4 style="margin-bottom:8px;">💡 ${esc(cn.title || "香港文化與詞彙小知識")}</h4>
             <p style="white-space:pre-line;">${esc(cn.content)}</p>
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

    // 5. 互動練習與短文朗讀
    if (state.currentTab === "practice") {
      const exHtml = (lesson.exercises || [])
        .map((ex, i) => {
          if (ex.type === "choice") {
            const opts = (ex.options || [])
              .map((opt) => `<button class="quiz-opt-btn" data-opt="${esc(opt)}" data-ans="${esc(ex.answer)}">${esc(opt)}</button>`)
              .join("");
            const audioBtn = ex.audio
              ? `<button class="pill-btn js-audio-trigger" data-audio="${esc(ex.audio)}" style="margin-bottom:10px;">🔊 播放聽力題</button>`
              : "";
            return `
              <div class="quiz-item">
                <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
                ${audioBtn}
                <div class="quiz-options">${opts}</div>
              </div>
            `;
          }
          // reveal 型翻卡對答案題
          return `
            <div class="quiz-item">
              <div class="quiz-q">${i + 1}. ${esc(ex.question)}</div>
              <button class="pill-btn js-reveal-btn">查看參考答案</button>
              <div class="quiz-answer-box">參考答案：<strong>${esc(ex.answer)}</strong></div>
            </div>
          `;
        })
        .join("");

      const rd = lesson.reading || {};
      const paras = (rd.paragraphs || [])
        .map((p) => `
          <div class="reading-para js-audio-trigger" data-audio="${esc(p.audio || rd.fullAudio || "")}">
            🔊 ${esc(p.text)}
          </div>
        `)
        .join("");

      return `
        <section class="section-card">
          <h3 class="section-title">互動練習</h3>
          ${exHtml || `<div class="empty-slot">尚未填入練習題（data.js → exercises）</div>`}
        </section>
        <section class="section-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
            <h3 class="section-title" style="margin-bottom:0;">${esc(rd.title || "短文朗讀")}</h3>
            <button class="pill-btn accent-btn js-audio-trigger" data-audio="${esc(rd.fullAudio || "")}">▶ 播放全文錄音</button>
          </div>
          ${paras || `<div class="empty-slot">尚未填入短文朗讀（data.js → reading.paragraphs）</div>`}
        </section>
      `;
    }
    return "";
  }

  // 渲染整頁課程
  function renderLesson() {
    const lesson = data.lessons.find((l) => l.id === state.currentLessonId) || data.lessons[0];
    els.currentPartBadge.textContent = `${lesson.part} · 第 ${String(lesson.id).padStart(2, "0")} 課`;

    const tabs = [
      { key: "dialogue", label: "💬 課文對話" },
      { key: "vocab", label: "🗂️ 詞彙卡片" },
      { key: "grammar", label: "📘 語音與語法" },
      { key: "culture", label: "🧋 趣談與傳意" },
      { key: "practice", label: "✏️ 練習與朗讀" }
    ];

    const tabsHtml = `
      <div class="tabs-bar">
        ${tabs
          .map((t) => `<button class="tab-btn ${state.currentTab === t.key ? "active" : ""}" data-tab="${t.key}">${t.label}</button>`)
          .join("")}
      </div>
    `;

    els.lessonContainer.innerHTML = renderCover(lesson) + tabsHtml + renderTabContent(lesson);

    // 綁定分頁切換事件
    els.lessonContainer.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopAudio();
        state.currentTab = btn.dataset.tab;
        renderLesson();
      });
    });

    // 綁定所有文字點擊播放音頻事件
    els.lessonContainer.querySelectorAll(".js-audio-trigger").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        playAudio(el.dataset.audio, el);
      });
    });

    // 綁定選擇題判斷
    els.lessonContainer.querySelectorAll(".quiz-opt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const siblings = btn.parentElement.querySelectorAll(".quiz-opt-btn");
        siblings.forEach((b) => b.classList.remove("correct", "wrong"));
        if (btn.dataset.opt === btn.dataset.ans) {
          btn.classList.add("correct");
          showToast("答啱喇！正確 ✅");
        } else {
          btn.classList.add("wrong");
          showToast("唔係呢個喎，再試下！");
        }
      });
    });

    // 綁定翻卡查看答案按鈕
    els.lessonContainer.querySelectorAll(".js-reveal-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ansBox = btn.nextElementSibling;
        const isShown = ansBox.classList.toggle("show");
        btn.textContent = isShown ? "隱藏參考答案" : "查看參考答案";
      });
    });
  }

  // 側邊欄抽屜控制（手機端）
  function openSidebar() {
    els.sidebar.classList.add("open");
    els.sidebarOverlay.classList.add("show");
  }

  function closeSidebar() {
    els.sidebar.classList.remove("open");
    els.sidebarOverlay.classList.remove("show");
  }

  // 頂部開關綁定
  els.togglePinyinBtn.addEventListener("click", () => {
    state.showPinyin = !state.showPinyin;
    document.body.classList.toggle("hide-pinyin", !state.showPinyin);
    els.togglePinyinBtn.classList.toggle("active", state.showPinyin);
    els.togglePinyinBtn.textContent = state.showPinyin ? "拼音：開" : "拼音：關";
  });

  els.toggleMandarinBtn.addEventListener("click", () => {
    state.showMandarin = !state.showMandarin;
    document.body.classList.toggle("hide-mandarin", !state.showMandarin);
    els.toggleMandarinBtn.classList.toggle("active", state.showMandarin);
    els.toggleMandarinBtn.textContent = state.showMandarin ? "對譯：開" : "對譯：關";
  });

  els.speedToggleBtn.addEventListener("click", () => {
    state.playbackRate = state.playbackRate === 1.0 ? 0.75 : 1.0;
    els.speedToggleBtn.textContent = `語速 ${state.playbackRate.toFixed(2).replace(/0$/, "")}x`;
    if (state.currentAudio) state.currentAudio.playbackRate = state.playbackRate;
    showToast(`已切換為 ${state.playbackRate} 倍速播放`);
  });

  els.menuToggleBtn.addEventListener("click", openSidebar);
  els.closeSidebarBtn.addEventListener("click", closeSidebar);
  els.sidebarOverlay.addEventListener("click", closeSidebar);

  // 初始化標題與頁面
  els.bookTitle.textContent = data.bookTitle || "粵語互動教程";
  els.bookSubtitle.textContent = data.bookSubtitle || "";
  renderNav();
  renderLesson();
})();