(() => {
  "use strict";

  const BANK = Array.isArray(window.QUIZ_BANK) ? window.QUIZ_BANK : [];
  const BANK_BY_ID = new Map(BANK.map((q) => [q.id, q]));
  const LETTERS = ["A", "B", "C", "D"];

  const STORAGE_KEY_SESSION = "sudia9_session_v1";
  const STORAGE_KEY_STATS = "sudia9_stats_v1";
  const STORAGE_KEY_PREFS = "sudia9_prefs_v1";

  const ICONS = {
    back: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`,
    next: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`,
    grid: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
    check: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`,
    x: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    rotate: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    flag: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4"/><path d="M5 4h11l-2 3.5L16 11H5"/></svg>`
  };

  /* ---------- Storage helpers ---------- */
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore quota/private-mode errors */
    }
  }

  function removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  }

  /* ---------- Persistent stats ---------- */
  const defaultStats = {
    historyBest: null,
    geoBest: null,
    allBest: null,
    wrongIds: []
  };
  let stats = Object.assign({}, defaultStats, loadJSON(STORAGE_KEY_STATS, {}));
  if (!Array.isArray(stats.wrongIds)) stats.wrongIds = [];
  stats.wrongIds = stats.wrongIds.filter((id) => BANK_BY_ID.has(id));

  /* ---------- App state ---------- */
  const prefs = {
    subject: "all", // "all" | "history" | "geo"
    mode: "practice", // "practice" | "exam"
    shuffleQuestions: true,
    shuffleOptions: true,
    effects: true
  };
  function applyEffectsClass() {
    document.documentElement.classList.toggle("reduce-motion", !prefs.effects);
  }
  (function loadPrefs() {
    const saved = loadJSON(STORAGE_KEY_PREFS, null);
    if (saved && typeof saved === "object") {
      if (saved.subject === "all" || saved.subject === "history" || saved.subject === "geo") {
        prefs.subject = saved.subject;
      }
      if (saved.mode === "practice" || saved.mode === "exam") prefs.mode = saved.mode;
      if (typeof saved.shuffleQuestions === "boolean") prefs.shuffleQuestions = saved.shuffleQuestions;
      if (typeof saved.shuffleOptions === "boolean") prefs.shuffleOptions = saved.shuffleOptions;
      if (typeof saved.effects === "boolean") prefs.effects = saved.effects;
    }
    applyEffectsClass();
  })();

  function effectsOn() {
    return prefs.effects !== false;
  }

  function savePrefs() {
    saveJSON(STORAGE_KEY_PREFS, prefs);
  }

  let state = {
    view: "home", // "home" | "quiz" | "result"
    session: null,
    reviewFilter: "all", // "all" | "wrong" | "correct"
    drawerOpen: false,
    modalOpen: false,
    navDir: "enter" // "enter" | "next" | "prev"
  };

  let scoreAnimFrame = 0;
  let timerInterval = 0;
  let lastFocusedBeforeModal = null;

  const appEl = document.getElementById("app");
  const backdropEl = document.getElementById("sheet-backdrop");
  const drawerEl = document.getElementById("sheet-drawer");
  const drawerBodyEl = document.getElementById("drawer-body");
  const drawerCloseEl = document.getElementById("drawer-close");
  const modalRootEl = document.getElementById("modal-root");

  /* ---------- Effects layer ---------- */
  function clearFx() {
    const layer = document.getElementById("fx-layer");
    if (layer) layer.innerHTML = "";
  }

  function launchConfetti() {
    if (!effectsOn()) return;
    const layer = document.getElementById("fx-layer");
    if (!layer) return;
    const colors = ["#ffffff", "#d4d4d4", "#a3a3a3", "#ededed", "#7a7a7a"];
    const count = 70;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("i");
      piece.className = "confetti";
      const size = 5 + Math.random() * 6;
      const dx = (Math.random() - 0.5) * 260;
      const dur = 1400 + Math.random() * 1400;
      const delay = Math.random() * 340;
      piece.style.left = `${8 + Math.random() * 84}%`;
      piece.style.width = `${size}px`;
      piece.style.height = `${size * (0.5 + Math.random() * 1.1)}px`;
      piece.style.backgroundColor = colors[i % colors.length];
      piece.style.setProperty("--dx", `${dx}px`);
      piece.style.animationDuration = `${dur}ms`;
      piece.style.animationDelay = `${delay}ms`;
      layer.appendChild(piece);
      setTimeout(() => piece.remove(), dur + delay + 120);
    }
  }

  /* ---------- Helpers ---------- */
  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function shuffleArray(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${String(sec).padStart(2, "0")}`;
  }

  function formatGrade10(correct, total) {
    if (!total) return "0,0";
    return ((correct / total) * 10).toFixed(1).replace(".", ",");
  }

  function subjectTitle(subject) {
    if (subject === "history") return "Lịch sử";
    if (subject === "geo") return "Địa lí";
    return "Lịch sử – Địa lí";
  }

  function getModeHint(mode) {
    return mode === "practice"
      ? "Hiện đúng/sai và giải thích ngắn ngay sau mỗi câu chọn"
      : "Chọn hết các câu rồi bấm chấm điểm một lượt như thi thật";
  }

  function restartAnim(el, className) {
    if (!el || !effectsOn()) return;
    el.classList.remove(className);
    // force reflow so keyframe replays cleanly
    void el.offsetWidth;
    el.classList.add(className);
  }

  function cancelScoreAnim() {
    if (scoreAnimFrame) {
      cancelAnimationFrame(scoreAnimFrame);
      scoreAnimFrame = 0;
    }
  }

  function updateTimerEl() {
    const s = state.session;
    const el = document.getElementById("quiz-timer");
    if (!s || !el) return;
    el.textContent = formatDuration(Date.now() - (s.startedAt || Date.now()));
  }

  function startTimer() {
    stopTimer();
    updateTimerEl();
    timerInterval = window.setInterval(updateTimerEl, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = 0;
    }
  }

  function openModal({ title, text, cancelLabel, confirmLabel, onConfirm }) {
    if (!modalRootEl) return;
    lastFocusedBeforeModal = document.activeElement;
    state.modalOpen = true;
    modalRootEl.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <h2 class="modal-title" id="modal-title">${esc(title)}</h2>
        <p class="modal-text">${esc(text)}</p>
        <div class="modal-actions">
          <button type="button" class="btn btn-secondary" data-modal="cancel">${esc(cancelLabel)}</button>
          <button type="button" class="btn btn-primary" data-modal="confirm">${esc(confirmLabel)}</button>
        </div>
      </div>
    `;
    modalRootEl.hidden = false;
    modalRootEl.classList.add("is-open");
    modalRootEl.querySelector('[data-modal="cancel"]').addEventListener("click", closeModal);
    modalRootEl.querySelector('[data-modal="confirm"]').addEventListener("click", () => {
      closeModal();
      onConfirm();
    });
    requestAnimationFrame(() => {
      const cancelBtn = modalRootEl.querySelector('[data-modal="cancel"]');
      if (cancelBtn) cancelBtn.focus();
    });
  }

  function closeModal() {
    if (!state.modalOpen || !modalRootEl) return;
    state.modalOpen = false;
    modalRootEl.classList.remove("is-open");
    modalRootEl.hidden = true;
    modalRootEl.innerHTML = "";
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      lastFocusedBeforeModal.focus();
    }
    lastFocusedBeforeModal = null;
  }

  function readSavedSession() {
    const saved = loadJSON(STORAGE_KEY_SESSION, null);
    if (!saved || !Array.isArray(saved.items) || saved.items.length === 0) return null;
    const valid = saved.items.every(
      (it) =>
        BANK_BY_ID.has(it.id) &&
        Array.isArray(it.order) &&
        it.order.length === 4 &&
        it.order.every((n) => Number.isInteger(n) && n >= 0 && n < 4)
    );
    if (!valid) return null;
    if (typeof saved.index !== "number" || saved.index < 0 || saved.index >= saved.items.length) {
      saved.index = 0;
    }
    if (!saved.answers || typeof saved.answers !== "object") saved.answers = {};
    if (!saved.flags || typeof saved.flags !== "object") saved.flags = {};
    return saved;
  }

  function persistSession() {
    if (state.session && !state.session.finishedAt) {
      state.session.lastActiveAt = Date.now();
      saveJSON(STORAGE_KEY_SESSION, state.session);
    }
  }

  function getSessionCounts(session) {
    let answered = 0;
    let correct = 0;
    let wrong = 0;
    for (const item of session.items) {
      const choice = session.answers[item.id];
      if (choice === undefined || choice === null) continue;
      answered++;
      const q = BANK_BY_ID.get(item.id);
      if (choice === q.answer) correct++;
      else wrong++;
    }
    return {
      total: session.items.length,
      answered,
      correct,
      wrong,
      skipped: session.items.length - answered
    };
  }

  function getSubmitLabel(s, counts) {
    if (s.mode === "practice") {
      return counts.answered === counts.total
        ? "Xem kết quả"
        : `Kết thúc (${counts.answered}/${counts.total})`;
    }
    return counts.answered === counts.total
      ? "Chấm điểm"
      : `Nộp bài (${counts.answered}/${counts.total})`;
  }

  /* ---------- Session actions ---------- */
  function startSession({ subject, mode, shuffleQuestions, shuffleOptions, customIds = null }) {
    cancelScoreAnim();
    let pool;
    if (Array.isArray(customIds) && customIds.length > 0) {
      pool = customIds.map((id) => BANK_BY_ID.get(id)).filter(Boolean);
    } else {
      pool = BANK.filter((q) => subject === "all" || q.subject === subject);
    }
    if (shuffleQuestions) pool = shuffleArray(pool);

    const items = pool.map((q) => ({
      id: q.id,
      order: shuffleOptions ? shuffleArray([0, 1, 2, 3]) : [0, 1, 2, 3]
    }));

    state.session = {
      subject: customIds ? "review" : subject,
      mode,
      shuffleQuestions,
      shuffleOptions,
      items,
      answers: {},
      flags: {},
      index: 0,
      startedAt: Date.now(),
      lastActiveAt: Date.now(),
      finishedAt: null
    };
    state.view = "quiz";
    state.navDir = "enter";
    state.reviewFilter = "all";
    persistSession();
    render(true);
    window.scrollTo(0, 0);
  }

  function resumeSession() {
    cancelScoreAnim();
    const saved = readSavedSession();
    if (!saved) return;
    if (typeof saved.lastActiveAt === "number" && saved.lastActiveAt > 0) {
      const away = Date.now() - saved.lastActiveAt;
      if (away > 0) saved.startedAt += away;
    }
    state.session = saved;
    state.view = "quiz";
    state.navDir = "enter";
    state.reviewFilter = "all";
    render(true);
    window.scrollTo(0, 0);
  }

  function selectAnswer(displayIdx) {
    const s = state.session;
    if (!s || state.view !== "quiz") return;
    const item = s.items[s.index];
    const q = BANK_BY_ID.get(item.id);
    if (!q) return;

    // Practice mode locks after answering so student can review feedback
    if (s.mode === "practice" && s.answers[item.id] !== undefined) return;

    const origIdx = item.order[displayIdx];
    s.answers[item.id] = origIdx;

    // Update persistent wrong-answer log immediately for practice feedback
    if (s.mode === "practice") {
      updateWrongLog(item.id, origIdx === q.answer);
    }

    persistSession();
    patchQuizAfterAnswer(s, item, q, origIdx);
  }

  function updateWrongLog(id, isCorrect) {
    const set = new Set(stats.wrongIds);
    if (isCorrect) set.delete(id);
    else set.add(id);
    stats.wrongIds = Array.from(set);
    saveJSON(STORAGE_KEY_STATS, stats);
  }

  function toggleFlag() {
    const s = state.session;
    if (!s || state.view !== "quiz") return;
    const item = s.items[s.index];
    if (!item) return;
    if (!s.flags || typeof s.flags !== "object") s.flags = {};
    const next = !s.flags[item.id];
    if (next) s.flags[item.id] = true;
    else delete s.flags[item.id];
    persistSession();

    const flagBtn = appEl.querySelector('[data-action="flag"]');
    if (flagBtn) {
      flagBtn.classList.toggle("is-flagged", next);
      flagBtn.setAttribute("aria-pressed", String(next));
      const label = flagBtn.querySelector(".flag-btn-label");
      if (label) label.textContent = next ? "Đã đánh dấu" : "Đánh dấu";
    }
    const roots = [appEl.querySelector(".sidebar"), document.getElementById("drawer-body")];
    for (const root of roots) {
      if (!root) continue;
      const cell = root.querySelector(`[data-jump="${s.index}"]`);
      if (cell) {
        cell.classList.toggle("is-flagged", next);
        cell.setAttribute("aria-label", `Câu ${s.index + 1}${next ? ", đã đánh dấu" : ""}`);
      }
    }
  }

  function requestFinish() {
    const s = state.session;
    if (!s) return;
    const counts = getSessionCounts(s);
    if (counts.answered === counts.total) {
      finishSession();
      return;
    }
    const missing = counts.total - counts.answered;
    const isExam = s.mode === "exam";
    openModal({
      title: isExam
        ? `Nộp bài khi còn ${missing} câu chưa làm?`
        : `Kết thúc khi còn ${missing} câu chưa làm?`,
      text: `Bạn đã trả lời ${counts.answered}/${counts.total} câu. ${missing} câu chưa làm sẽ tính là bỏ qua.`,
      cancelLabel: "Làm tiếp",
      confirmLabel: isExam ? "Vẫn nộp bài" : "Vẫn kết thúc",
      onConfirm: finishSession
    });
  }

  function finishSession() {
    const s = state.session;
    if (!s) return;
    s.finishedAt = Date.now();

    const wrongSet = new Set(stats.wrongIds);
    for (const item of s.items) {
      const q = BANK_BY_ID.get(item.id);
      const ans = s.answers[item.id];
      if (ans === q.answer) {
        wrongSet.delete(item.id);
      } else if (ans !== undefined) {
        wrongSet.add(item.id);
      }
    }
    stats.wrongIds = Array.from(wrongSet);

    const counts = getSessionCounts(s);
    if (s.subject === "history" && counts.total === 25) {
      if (stats.historyBest === null || counts.correct > stats.historyBest) {
        stats.historyBest = counts.correct;
      }
    } else if (s.subject === "geo" && counts.total === 25) {
      if (stats.geoBest === null || counts.correct > stats.geoBest) {
        stats.geoBest = counts.correct;
      }
    } else if (s.subject === "all" && counts.total === 50) {
      if (stats.allBest === null || counts.correct > stats.allBest) {
        stats.allBest = counts.correct;
      }
    }

    saveJSON(STORAGE_KEY_STATS, stats);
    removeStorage(STORAGE_KEY_SESSION);
    closeDrawer();
    state.view = "result";
    state.reviewFilter = counts.wrong + counts.skipped > 0 ? "wrong" : "all";
    render(true);
    window.scrollTo(0, 0);
  }

  function goToQuestion(idx) {
    const s = state.session;
    if (!s) return;
    if (idx < 0 || idx >= s.items.length || idx === s.index) return;
    state.navDir = idx > s.index ? "next" : "prev";
    s.index = idx;
    persistSession();
    closeDrawer();
    renderQuiz(true);
    window.scrollTo(0, 0);
  }

  function goHome() {
    cancelScoreAnim();
    closeDrawer();
    state.view = "home";
    state.session = null;
    render(true);
    window.scrollTo(0, 0);
  }

  /* ---------- Drawer ---------- */
  function openDrawer() {
    if (!state.session) return;
    state.drawerOpen = true;
    drawerBodyEl.innerHTML = buildAnswerSheetHTML(state.session, false);
    bindSheetEvents(drawerBodyEl);
    backdropEl.hidden = false;
    drawerEl.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      backdropEl.classList.add("is-open");
      drawerEl.classList.add("is-open");
    });
  }

  function closeDrawer() {
    if (!state.drawerOpen) return;
    state.drawerOpen = false;
    backdropEl.classList.remove("is-open");
    drawerEl.classList.remove("is-open");
    drawerEl.setAttribute("aria-hidden", "true");
    setTimeout(() => {
      if (!state.drawerOpen) backdropEl.hidden = true;
    }, 220);
  }

  backdropEl.addEventListener("click", closeDrawer);
  drawerCloseEl.addEventListener("click", closeDrawer);
  if (modalRootEl) {
    modalRootEl.addEventListener("click", (e) => {
      if (e.target === modalRootEl) closeModal();
    });
  }

  /* ---------- Home view (in-place toggle/segment transitions) ---------- */
  function setupFlashcards() {
    const panel = appEl.querySelector("#essay-panel");
    const filters = panel.querySelectorAll("[data-deck]");
    const card = panel.querySelector(".flashcard");
    const prev = panel.querySelector(".card-prev");
    const next = panel.querySelector(".card-next");
    const cards = Object.entries(window.ESSAY_BANK).flatMap(([subject, questions]) =>
      questions.map((q, i) => ({ ...q, subject, number: i + 1 }))
    );
    let deck = cards;
    let index = 0;

    function showCard(i) {
      index = i;
      const { subject, number, question, points } = deck[i];
      const label = `${subjectTitle(subject)} · Câu ${number}`;
      card.classList.remove("is-flipped");
      card.innerHTML = `
        <span class="card-inner">
          <span class="card-face card-front" aria-hidden="false">
            <span class="card-label mono">${label}</span>
            <span class="card-question">${esc(question)}</span>
            <span class="card-hint">${ICONS.rotate} Lật thẻ xem đáp án</span>
          </span>
          <span class="card-face card-back" aria-hidden="true">
            <span class="card-label mono">${label} · Đáp án</span>
            <span class="card-points">${points.map(point => `<span>${esc(point)}</span>`).join("")}</span>
            <span class="card-hint">${ICONS.rotate} Xem lại câu hỏi</span>
          </span>
        </span>`;
      panel.querySelector(".card-count").textContent = `${i + 1} / ${deck.length}`;
      prev.disabled = i === 0;
      next.innerHTML = i === deck.length - 1 ? `${ICONS.rotate} Học lại` : `Thẻ sau ${ICONS.next}`;
    }

    filters.forEach(btn => btn.addEventListener("click", () => {
      if (btn.getAttribute("aria-pressed") === "true") return;
      filters.forEach(option => {
        option.classList.toggle("is-active", option === btn);
        option.setAttribute("aria-pressed", String(option === btn));
      });
      const subject = btn.dataset.deck;
      deck = subject === "all" ? cards : cards.filter(q => q.subject === subject);
      showCard(0);
    }));
    card.addEventListener("click", () => {
      const flipped = card.classList.toggle("is-flipped");
      const front = card.querySelector(".card-front");
      const back = card.querySelector(".card-back");
      if (front) front.setAttribute("aria-hidden", String(flipped));
      if (back) back.setAttribute("aria-hidden", String(!flipped));
    });
    prev.addEventListener("click", () => showCard(index - 1));
    next.addEventListener("click", () => showCard((index + 1) % deck.length));
    showCard(0);
  }

  function renderHome(animate) {
    stopTimer();
    clearFx();
    const saved = readSavedSession();
    const savedCounts = saved ? getSessionCounts(saved) : null;
    const wrongCount = stats.wrongIds.length;

    const resumeHTML = saved
      ? `
        <div class="resume-bar">
          <div class="resume-info">
            <span class="resume-title">Đang làm dở · ${esc(
              saved.subject === "review" ? "Ôn lại câu sai" : subjectTitle(saved.subject)
            )}</span>
            <span class="resume-meta mono">${savedCounts.answered}/${savedCounts.total} câu · ${
              saved.mode === "practice" ? "Luyện tập" : "Thi thử"
            }</span>
          </div>
          <div class="resume-actions">
            <button type="button" class="btn btn-ghost" data-action="discard-session">Bỏ</button>
            <button type="button" class="btn btn-primary" data-action="resume-session">Tiếp tục</button>
          </div>
        </div>
      `
      : "";

    const historyBest = stats.historyBest !== null ? `${stats.historyBest}/25` : "Chưa có";
    const geoBest = stats.geoBest !== null ? `${stats.geoBest}/25` : "Chưa có";
    const historyMeta =
      stats.historyBest !== null ? `${formatGrade10(stats.historyBest, 25)} điểm cao nhất` : "Chưa hoàn thành lượt nào";
    const geoMeta =
      stats.geoBest !== null ? `${formatGrade10(stats.geoBest, 25)} điểm cao nhất` : "Chưa hoàn thành lượt nào";
    const allBest = stats.allBest !== null ? `${stats.allBest}/50` : "Chưa có";
    const allMeta =
      stats.allBest !== null ? `${formatGrade10(stats.allBest, 50)} điểm cao nhất` : "Chưa hoàn thành lượt nào";

    appEl.innerHTML = `
      <main class="home-shell">
        <div class="home-container${animate ? " enter-stagger" : ""}">
          <header class="home-header">
            <div class="home-eyebrow">
              <span class="home-eyebrow-dot" aria-hidden="true"></span>
              <span>Cuối kì I · 60 câu</span>
            </div>
            <h1 class="home-title">Ôn tập Lịch sử – Địa lí 9</h1>
          </header>

          <div class="seg-group seg-group-2" role="group" aria-label="Dạng câu hỏi">
            <button class="seg-btn is-active" aria-pressed="true" aria-controls="quiz-panel">Trắc nghiệm <span class="seg-sub">50 câu</span></button>
            <button class="seg-btn" aria-pressed="false" aria-controls="essay-panel">Tự luận <span class="seg-sub">10 thẻ học</span></button>
          </div>

          <div id="essay-panel" hidden>
            <div class="seg-group" role="group" aria-label="Chọn bộ thẻ">
              <button class="seg-btn is-active" data-deck="all" aria-pressed="true">Tất cả</button>
              <button class="seg-btn" data-deck="history" aria-pressed="false">Lịch sử</button>
              <button class="seg-btn" data-deck="geo" aria-pressed="false">Địa lí</button>
            </div>
            <div aria-live="polite" aria-atomic="true">
              <button class="flashcard" type="button"></button>
            </div>
            <div class="card-nav">
              <button class="btn btn-secondary card-prev">${ICONS.back} Thẻ trước</button>
              <span class="card-count mono"></span>
              <button class="btn btn-primary card-next"></button>
            </div>
          </div>

          <div id="quiz-panel">
          ${resumeHTML}

          <section class="setup-card" aria-label="Cài đặt bài kiểm tra">
            <div class="field">
              <span class="field-label">Phần câu hỏi</span>
              <div class="seg-group" role="radiogroup" aria-label="Chọn phần câu hỏi">
                <button type="button" role="radio" aria-checked="${prefs.subject === "all"}" class="seg-btn${
      prefs.subject === "all" ? " is-active" : ""
    }" data-subject="all">
                  <span>Tất cả</span>
                  <span class="seg-sub">50 câu</span>
                </button>
                <button type="button" role="radio" aria-checked="${prefs.subject === "history"}" class="seg-btn${
      prefs.subject === "history" ? " is-active" : ""
    }" data-subject="history">
                  <span>Lịch sử</span>
                  <span class="seg-sub">25 câu</span>
                </button>
                <button type="button" role="radio" aria-checked="${prefs.subject === "geo"}" class="seg-btn${
      prefs.subject === "geo" ? " is-active" : ""
    }" data-subject="geo">
                  <span>Địa lí</span>
                  <span class="seg-sub">25 câu</span>
                </button>
              </div>
            </div>

            <div class="field">
              <span class="field-label">Chế độ làm bài</span>
              <div class="seg-group seg-group-2" role="radiogroup" aria-label="Chọn chế độ">
                <button type="button" role="radio" aria-checked="${prefs.mode === "practice"}" class="seg-btn${
      prefs.mode === "practice" ? " is-active" : ""
    }" data-mode="practice">
                  <span>Luyện tập</span>
                </button>
                <button type="button" role="radio" aria-checked="${prefs.mode === "exam"}" class="seg-btn${
      prefs.mode === "exam" ? " is-active" : ""
    }" data-mode="exam">
                  <span>Thi thử</span>
                </button>
              </div>
              <p class="mode-hint" id="mode-hint">${esc(getModeHint(prefs.mode))}</p>
            </div>

            <div class="toggle-list">
              <button type="button" role="switch" aria-checked="${prefs.shuffleQuestions}" class="toggle-row" data-toggle="shuffleQuestions">
                <span class="toggle-text">Trộn thứ tự câu hỏi</span>
                <span class="switch" aria-hidden="true"></span>
              </button>
              <button type="button" role="switch" aria-checked="${prefs.shuffleOptions}" class="toggle-row" data-toggle="shuffleOptions">
                <span class="toggle-text">Trộn đáp án A–D</span>
                <span class="switch" aria-hidden="true"></span>
              </button>
              <button type="button" role="switch" aria-checked="${prefs.effects}" class="toggle-row" data-toggle="effects">
                <span class="toggle-text">Hiệu ứng chuyển động</span>
                <span class="switch" aria-hidden="true"></span>
              </button>
            </div>

            <div class="setup-actions">
              <button type="button" class="btn btn-primary btn-block" data-action="start">Bắt đầu làm bài</button>
              ${
                wrongCount > 0
                  ? `<button type="button" class="btn btn-secondary btn-block" data-action="review-saved-wrong">${ICONS.rotate}<span>Ôn lại ${wrongCount} câu từng sai</span></button>`
                  : ""
              }
            </div>
          </section>

          <section class="subject-stats" aria-label="Kết quả cao nhất">
            <div class="stat-card">
              <span class="stat-label">Tất cả</span>
              <span class="stat-value">${allBest}</span>
              <span class="stat-meta">${allMeta}</span>
            </div>
            <div class="stat-card">
              <span class="stat-label">Lịch sử</span>
              <span class="stat-value">${historyBest}</span>
              <span class="stat-meta">${historyMeta}</span>
            </div>
            <div class="stat-card">
              <span class="stat-label">Địa lí</span>
              <span class="stat-value">${geoBest}</span>
              <span class="stat-meta">${geoMeta}</span>
            </div>
          </section>

          <p class="home-note">Tiến độ và điểm cao nhất được lưu ngay trên trình duyệt của bạn</p>
          </div>
        </div>
      </main>
    `;

    const formats = appEl.querySelectorAll("[aria-controls]");
    formats.forEach(btn => btn.addEventListener("click", () => {
      formats.forEach(option => {
        const active = option === btn;
        option.classList.toggle("is-active", active);
        option.setAttribute("aria-pressed", String(active));
        document.getElementById(option.getAttribute("aria-controls")).hidden = !active;
      });
    }));
    setupFlashcards();

    // Patch active states in place so switches & pills animate smoothly
    appEl.querySelectorAll("[data-subject]").forEach((btn) => {
      btn.addEventListener("click", () => {
        prefs.subject = btn.dataset.subject;
        savePrefs();
        appEl.querySelectorAll("[data-subject]").forEach((b) => {
          const active = b.dataset.subject === prefs.subject;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-checked", String(active));
        });
      });
    });

    appEl.querySelectorAll("[data-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (prefs.mode === btn.dataset.mode) return;
        prefs.mode = btn.dataset.mode;
        savePrefs();
        appEl.querySelectorAll("[data-mode]").forEach((b) => {
          const active = b.dataset.mode === prefs.mode;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-checked", String(active));
        });
        const hintEl = document.getElementById("mode-hint");
        if (hintEl) {
          hintEl.classList.add("is-swapping");
          setTimeout(() => {
            hintEl.textContent = getModeHint(prefs.mode);
            hintEl.classList.remove("is-swapping");
          }, 120);
        }
      });
    });

    appEl.querySelectorAll("[data-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.toggle;
        prefs[key] = !prefs[key];
        if (key === "effects") applyEffectsClass();
        savePrefs();
        btn.setAttribute("aria-checked", String(prefs[key]));
      });
    });

    const startBtn = appEl.querySelector('[data-action="start"]');
    if (startBtn) startBtn.addEventListener("click", () => startSession(prefs));

    const wrongBtn = appEl.querySelector('[data-action="review-saved-wrong"]');
    if (wrongBtn) {
      wrongBtn.addEventListener("click", () =>
        startSession({
          subject: "review",
          mode: "practice",
          shuffleQuestions: prefs.shuffleQuestions,
          shuffleOptions: prefs.shuffleOptions,
          customIds: stats.wrongIds.slice()
        })
      );
    }

    const resumeBtn = appEl.querySelector('[data-action="resume-session"]');
    if (resumeBtn) resumeBtn.addEventListener("click", resumeSession);

    const discardBtn = appEl.querySelector('[data-action="discard-session"]');
    if (discardBtn) {
      discardBtn.addEventListener("click", () => {
        removeStorage(STORAGE_KEY_SESSION);
        const bar = appEl.querySelector(".resume-bar");
        if (bar && effectsOn()) {
          bar.style.transition = "opacity 180ms cubic-bezier(0.22, 1, 0.36, 1), transform 180ms cubic-bezier(0.22, 1, 0.36, 1)";
          bar.style.opacity = "0";
          bar.style.transform = "translateY(-4px)";
          setTimeout(() => bar.remove(), 190);
        } else if (bar) {
          bar.remove();
        }
      });
    }
  }

  /* ---------- Answer sheet ---------- */
  function buildAnswerSheetHTML(s, includeHeader = true) {
    const counts = getSessionCounts(s);
    const hasBoth =
      s.items.some((it) => BANK_BY_ID.get(it.id).subject === "history") &&
      s.items.some((it) => BANK_BY_ID.get(it.id).subject === "geo");

    function renderGridGroup(entries, label) {
      const cells = entries
        .map(({ item, idx }) => {
          const q = BANK_BY_ID.get(item.id);
          const ans = s.answers[item.id];
          const classes = ["sheet-cell"];
          const flagged = !!(s.flags && s.flags[item.id]);
          if (idx === s.index) classes.push("is-current");
          if (flagged) classes.push("is-flagged");
          if (ans !== undefined) {
            if (s.mode === "practice") {
              classes.push(ans === q.answer ? "is-ok" : "is-err");
            } else {
              classes.push("is-answered");
            }
          }
          const displayNum = hasBoth && !s.shuffleQuestions ? q.number : idx + 1;
          return `<button type="button" class="${classes.join(" ")}" data-jump="${idx}" aria-label="Câu ${
            idx + 1
          }${flagged ? ", đã đánh dấu" : ""}">${displayNum}</button>`;
        })
        .join("");
      return `
        <div class="sheet-section">
          ${
            label
              ? `<div class="sheet-section-label"><span>${label}</span><span class="mono">${entries.length}</span></div>`
              : ""
          }
          <div class="sheet-grid">${cells}</div>
        </div>
      `;
    }

    let groupsHTML = "";
    if (hasBoth && !s.shuffleQuestions) {
      const historyEntries = [];
      const geoEntries = [];
      s.items.forEach((item, idx) => {
        const q = BANK_BY_ID.get(item.id);
        if (q.subject === "history") historyEntries.push({ item, idx });
        else geoEntries.push({ item, idx });
      });
      groupsHTML =
        renderGridGroup(historyEntries, "Lịch sử") + renderGridGroup(geoEntries, "Địa lí");
    } else {
      const allEntries = s.items.map((item, idx) => ({ item, idx }));
      groupsHTML = renderGridGroup(allEntries, "");
    }

    const legendHTML =
      s.mode === "practice"
        ? `
          <div class="sheet-legend">
            <span class="legend-item"><span class="legend-swatch is-ok"></span>Đúng</span>
            <span class="legend-item"><span class="legend-swatch is-err"></span>Sai</span>
            <span class="legend-item"><span class="legend-swatch"></span>Chưa làm</span>
            <span class="legend-item"><span class="legend-swatch is-flag"></span>Đánh dấu</span>
          </div>
        `
        : `
          <div class="sheet-legend">
            <span class="legend-item"><span class="legend-swatch is-accent"></span>Đã chọn</span>
            <span class="legend-item"><span class="legend-swatch"></span>Chưa làm</span>
            <span class="legend-item"><span class="legend-swatch is-flag"></span>Đánh dấu</span>
          </div>
        `;

    const submitLabel = getSubmitLabel(s, counts);

    return `
      ${
        includeHeader
          ? `<div class="sidebar-header"><h2 class="sidebar-title">Phiếu trả lời</h2><span class="sidebar-count" id="sidebar-count">${counts.answered}/${counts.total}</span></div>`
          : ""
      }
      ${groupsHTML}
      ${legendHTML}
      <button type="button" class="btn ${
        counts.answered === counts.total ? "btn-primary" : "btn-secondary"
      } btn-block" data-action="finish">${submitLabel}</button>
    `;
  }

  function bindSheetEvents(rootEl) {
    rootEl.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => goToQuestion(Number(btn.dataset.jump)));
    });
    const finishBtn = rootEl.querySelector('[data-action="finish"]');
    if (finishBtn) finishBtn.addEventListener("click", requestFinish);
  }

  /* ---------- Quiz view (in-place patching for smooth morphs) ---------- */
  function patchQuizAfterAnswer(s, item, q, chosenOrig) {
    const counts = getSessionCounts(s);
    const isPractice = s.mode === "practice";
    const isOk = chosenOrig === q.answer;
    const isLast = s.index === s.items.length - 1;

    // 1. Update progress bar smoothly via transform: scaleX
    const progressEl = appEl.querySelector(".progress-fill");
    if (progressEl) {
      const ratio = counts.total ? counts.answered / counts.total : 0;
      progressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    // 2. Update option buttons in place so colors/borders transition cleanly
    const cardEl = appEl.querySelector(".question-card");
    if (cardEl) cardEl.classList.remove("has-option-stagger");

    const optionBtns = appEl.querySelectorAll("[data-opt]");
    item.order.forEach((origIdx, displayIdx) => {
      const btn = optionBtns[displayIdx];
      if (!btn) return;
      const statusEl = btn.querySelector(".option-status");
      btn.classList.remove("is-selected", "is-correct", "is-wrong", "is-muted", "anim-correct", "anim-wrong");

      if (isPractice) {
        btn.disabled = true;
        if (origIdx === q.answer) {
          btn.classList.add("is-correct");
          if (statusEl) {
            statusEl.innerHTML = ICONS.check;
            statusEl.classList.add("is-drawing");
          }
          if (isOk) restartAnim(btn, "anim-correct");
        } else if (origIdx === chosenOrig) {
          btn.classList.add("is-wrong");
          if (statusEl) {
            statusEl.innerHTML = ICONS.x;
            statusEl.classList.add("is-drawing");
          }
          restartAnim(btn, "anim-wrong");
        } else {
          btn.classList.add("is-muted");
          if (statusEl) {
            statusEl.innerHTML = "";
            statusEl.classList.remove("is-drawing");
          }
        }
      } else {
        if (origIdx === chosenOrig) {
          btn.classList.add("is-selected");
        }
      }
    });

    // 3. Reveal explanation banner smoothly in Practice mode
    if (isPractice) {
      const slot = appEl.querySelector("#feedback-slot");
      if (slot) {
        const correctDisplayIdx = item.order.indexOf(q.answer);
        const headText = isOk
          ? `Chính xác · Đáp án ${LETTERS[correctDisplayIdx]}`
          : `Chưa đúng · Đáp án đúng là ${LETTERS[correctDisplayIdx]}`;
        slot.innerHTML = `
          <div class="feedback ${isOk ? "is-ok" : "is-err"} is-entering" role="status" aria-live="polite">
            <div class="feedback-head">${headText}</div>
            <p class="feedback-text">${esc(q.explanation)}</p>
          </div>
        `;
      }
    }

    // 4. Update tallies and counters with subtle bump
    const okEl = appEl.querySelector("#tally-ok");
    const errEl = appEl.querySelector("#tally-err");
    const examCountEl = appEl.querySelector("#tally-exam");
    if (okEl) {
      const prev = okEl.textContent;
      const next = `${counts.correct} đúng`;
      okEl.textContent = next;
      if (prev !== next) restartAnim(okEl, "is-bump");
    }
    if (errEl) {
      const prev = errEl.textContent;
      const next = `${counts.wrong} sai`;
      errEl.textContent = next;
      if (prev !== next) restartAnim(errEl, "is-bump");
    }
    if (examCountEl) {
      examCountEl.textContent = `Đã chọn ${counts.answered}/${counts.total}`;
    }

    const mobOk = appEl.querySelector("#mob-ok");
    const mobErr = appEl.querySelector("#mob-err");
    const mobExam = appEl.querySelector("#mob-exam");
    if (mobOk) {
      const next = String(counts.correct);
      if (mobOk.textContent !== next) {
        mobOk.textContent = next;
        restartAnim(mobOk, "is-bump");
      }
    }
    if (mobErr) {
      const next = String(counts.wrong);
      if (mobErr.textContent !== next) {
        mobErr.textContent = next;
        restartAnim(mobErr, "is-bump");
      }
    }
    if (mobExam) mobExam.textContent = `${counts.answered}/${counts.total}`;

    const sheetToggleCount = appEl.querySelector("#sheet-toggle-count");
    if (sheetToggleCount) sheetToggleCount.textContent = `${counts.answered}/${counts.total}`;

    const sidebarCount = appEl.querySelector("#sidebar-count");
    if (sidebarCount) sidebarCount.textContent = `${counts.answered}/${counts.total}`;

    // 5. Update the matching cell in the desktop sidebar with subtle tick
    const cell = appEl.querySelector(`.sidebar [data-jump="${s.index}"]`);
    if (cell) {
      cell.classList.remove("is-answered", "is-ok", "is-err");
      if (isPractice) cell.classList.add(isOk ? "is-ok" : "is-err");
      else cell.classList.add("is-answered");
      restartAnim(cell, "is-tick");
    }

    // 6. Update finish button label & primary style
    const finishBtn = appEl.querySelector('.sidebar [data-action="finish"]');
    if (finishBtn) {
      finishBtn.textContent = getSubmitLabel(s, counts);
      finishBtn.classList.toggle("btn-primary", counts.answered === counts.total);
      finishBtn.classList.toggle("btn-secondary", counts.answered !== counts.total);
    }

    // 7. Promote "Câu tiếp" button after answering in Practice mode
    const nextBtn = appEl.querySelector('[data-action="next"]');
    if (nextBtn && (isLast || isPractice)) {
      nextBtn.classList.remove("btn-secondary");
      nextBtn.classList.add("btn-primary");
    }
  }

  function renderQuiz(animate) {
    clearFx();
    const s = state.session;
    if (!s) return renderHome(true);

    const item = s.items[s.index];
    const q = BANK_BY_ID.get(item.id);
    const chosenOrig = s.answers[item.id];
    const hasAnswered = chosenOrig !== undefined;
    const isPracticeGraded = s.mode === "practice" && hasAnswered;
    const counts = getSessionCounts(s);
    const progressRatio = counts.total ? counts.answered / counts.total : 0;
    const isLast = s.index === s.items.length - 1;
    const isFlagged = !!(s.flags && s.flags[item.id]);

    const optionsHTML = item.order
      .map((origIdx, displayIdx) => {
        const classes = ["option"];
        let statusIcon = "";

        if (isPracticeGraded) {
          if (origIdx === q.answer) {
            classes.push("is-correct");
            statusIcon = ICONS.check;
          } else if (origIdx === chosenOrig) {
            classes.push("is-wrong");
            statusIcon = ICONS.x;
          } else {
            classes.push("is-muted");
          }
        } else if (chosenOrig === origIdx) {
          classes.push("is-selected");
        }

        return `
          <button type="button" class="${classes.join(" ")}" data-opt="${displayIdx}" ${
          isPracticeGraded ? "disabled" : ""
        }>
            <span class="option-key">${LETTERS[displayIdx]}</span>
            <span class="option-label">${esc(q.options[origIdx])}</span>
            <span class="option-status">${statusIcon}</span>
          </button>
        `;
      })
      .join("");

    let feedbackHTML = "";
    if (isPracticeGraded) {
      const isOk = chosenOrig === q.answer;
      const correctDisplayIdx = item.order.indexOf(q.answer);
      const headText = isOk
        ? `Chính xác · Đáp án ${LETTERS[correctDisplayIdx]}`
        : `Chưa đúng · Đáp án đúng là ${LETTERS[correctDisplayIdx]}`;
      feedbackHTML = `
        <div class="feedback ${isOk ? "is-ok" : "is-err"}" role="status" aria-live="polite">
          <div class="feedback-head">${headText}</div>
          <p class="feedback-text">${esc(q.explanation)}</p>
        </div>
      `;
    }

    const tallyDesktop =
      s.mode === "practice"
        ? `<div class="tally-inline"><span class="tally-ok" id="tally-ok">${counts.correct} đúng</span><span class="tally-err" id="tally-err">${counts.wrong} sai</span></div>`
        : `<div class="tally-inline"><span id="tally-exam">Đã chọn ${counts.answered}/${counts.total}</span></div>`;

    const tallyMobile =
      s.mode === "practice"
        ? `<div class="meta-tally-mobile"><span class="tally-ok" id="mob-ok">${counts.correct}</span><span class="meta-sep">/</span><span class="tally-err" id="mob-err">${counts.wrong}</span></div>`
        : `<div class="meta-tally-mobile mono" id="mob-exam">${counts.answered}/${counts.total}</div>`;

    const nextLabel = isLast
      ? s.mode === "practice"
        ? "Xem kết quả"
        : "Chấm điểm"
      : "Câu tiếp";

    const nextIsPrimary = isLast || isPracticeGraded;
    const motionClass =
      animate && effectsOn()
        ? state.navDir === "next"
          ? " slide-next"
          : state.navDir === "prev"
          ? " slide-prev"
          : " enter"
        : "";
    const staggerOptions = animate && effectsOn() && !hasAnswered;

    appEl.innerHTML = `
      <div class="quiz-shell">
        <header class="topbar">
          <div class="topbar-inner">
            <div class="topbar-left">
              <button type="button" class="btn-ghost" data-action="home" aria-label="Quay về trang chủ">
                ${ICONS.back}
                <span>Thoát</span>
              </button>
            </div>
            <div class="topbar-center">
              <span class="topbar-subject-text">${esc(q.subjectName)}</span>
              <span class="topbar-count">${s.index + 1}/${counts.total}</span>
              <span class="topbar-time mono" id="quiz-timer" aria-label="Thời gian đã làm">0:00</span>
            </div>
            <div class="topbar-right">
              ${tallyDesktop}
              <button type="button" class="sheet-toggle" data-action="open-drawer" aria-label="Mở phiếu trả lời">
                ${ICONS.grid}
                <span class="mono" id="sheet-toggle-count">${counts.answered}/${counts.total}</span>
              </button>
            </div>
          </div>
          <div class="progress-track" aria-hidden="true">
            <div class="progress-fill" style="transform: scaleX(${progressRatio.toFixed(4)})"></div>
          </div>
        </header>

        <main class="quiz-main">
          <section class="question-column">
            <article class="question-card${motionClass}${
      staggerOptions ? " has-option-stagger" : ""
    }" aria-label="Câu hỏi">
              <div class="question-meta">
                <div class="meta-left">
                  <span class="meta-subject">
                    <span class="meta-dot ${
                      q.subject === "history" ? "meta-dot-history" : "meta-dot-geo"
                    }" aria-hidden="true"></span>
                    <span>${esc(q.subjectName)}</span>
                  </span>
                  <span class="meta-sep">·</span>
                  <span class="mono">Câu ${q.number} gốc</span>
                </div>
                <div class="meta-right">
                  ${tallyMobile}
                  <button type="button" class="flag-btn${isFlagged ? " is-flagged" : ""}" data-action="flag" aria-pressed="${isFlagged}" aria-label="Đánh dấu câu hỏi" title="Đánh dấu để xem lại (F)">
                    ${ICONS.flag}
                    <span class="flag-btn-label">${isFlagged ? "Đã đánh dấu" : "Đánh dấu"}</span>
                  </button>
                </div>
              </div>

              <h1 class="question-text">${esc(q.question)}</h1>

              <div class="options" role="group" aria-label="Các phương án trả lời">
                ${optionsHTML}
              </div>

              <div id="feedback-slot">${feedbackHTML}</div>
            </article>

            <nav class="quiz-nav" aria-label="Điều hướng câu hỏi">
              <div class="quiz-nav-inner">
                <button type="button" class="btn btn-secondary" data-action="prev" ${
                  s.index === 0 ? "disabled" : ""
                }>
                  ${ICONS.back}
                  <span>Câu trước</span>
                </button>
                <button type="button" class="btn ${
                  nextIsPrimary ? "btn-primary" : "btn-secondary"
                }" data-action="next">
                  <span>${nextLabel}</span>
                  ${isLast ? "" : ICONS.next}
                </button>
              </div>
            </nav>

            <div class="shortcuts-hint" aria-hidden="true">
              <span class="shortcut-item"><kbd class="keycap">1–4</kbd> hoặc <kbd class="keycap">A–D</kbd> Chọn đáp án</span>
              <span class="shortcut-item"><kbd class="keycap">←</kbd><kbd class="keycap">→</kbd> Chuyển câu</span>
              <span class="shortcut-item"><kbd class="keycap">Enter</kbd> Tiếp tục</span>
              <span class="shortcut-item"><kbd class="keycap">F</kbd> Đánh dấu</span>
            </div>
          </section>

          <aside class="sidebar" aria-label="Phiếu trả lời">
            ${buildAnswerSheetHTML(s, true)}
          </aside>
        </main>
      </div>
    `;

    appEl.querySelector('[data-action="home"]').addEventListener("click", goHome);
    appEl.querySelector('[data-action="open-drawer"]').addEventListener("click", openDrawer);
    appEl.querySelector('[data-action="flag"]').addEventListener("click", toggleFlag);
    appEl.querySelector('[data-action="prev"]').addEventListener("click", () => {
      if (s.index > 0) goToQuestion(s.index - 1);
    });
    appEl.querySelector('[data-action="next"]').addEventListener("click", () => {
      if (isLast) requestFinish();
      else goToQuestion(s.index + 1);
    });

    appEl.querySelectorAll("[data-opt]").forEach((btn) => {
      btn.addEventListener("click", () => selectAnswer(Number(btn.dataset.opt)));
    });

    const sidebar = appEl.querySelector(".sidebar");
    if (sidebar) bindSheetEvents(sidebar);

    startTimer();
  }

  /* ---------- Result view ---------- */
  function buildReviewListHTML(s, filter) {
    const entries = s.items
      .map((item, idx) => {
        const q = BANK_BY_ID.get(item.id);
        const ans = s.answers[item.id];
        const isCorrect = ans === q.answer;
        return { item, idx, q, ans, isCorrect };
      })
      .filter((entry) => {
        if (filter === "wrong") return !entry.isCorrect;
        if (filter === "correct") return entry.isCorrect;
        return true;
      });

    if (entries.length === 0) {
      return `<div class="empty-state">Không có câu nào trong nhóm này</div>`;
    }

    return entries
      .map(({ item, idx, q, ans, isCorrect }) => {
        const correctDisplayIdx = item.order.indexOf(q.answer);
        const userDisplayIdx = ans !== undefined ? item.order.indexOf(ans) : -1;
        const badge = isCorrect
          ? `<span class="review-badge is-ok">Đúng</span>`
          : ans === undefined
          ? `<span class="review-badge is-err">Chưa chọn</span>`
          : `<span class="review-badge is-err">Sai</span>`;

        const userLine =
          !isCorrect && ans !== undefined
            ? `<span class="ans-user-wrong">Bạn chọn: ${LETTERS[userDisplayIdx]}. ${esc(
                q.options[ans]
              )}</span>`
            : "";

        const flagged = !!(s.flags && s.flags[item.id]);
        return `
          <article class="review-item ${isCorrect ? "" : "is-err"}">
            <div class="review-item-head">
              <span>${esc(q.subjectName)} · Câu ${q.number} gốc (lượt ${idx + 1})</span>
              <span class="review-badges">
                ${flagged ? `<span class="review-badge is-flag">Đã đánh dấu</span>` : ""}
                ${badge}
              </span>
            </div>
            <h3 class="review-q">${esc(q.question)}</h3>
            <div class="review-answers">
              ${userLine}
              <span class="ans-correct">Đáp án đúng: ${LETTERS[correctDisplayIdx]}. ${esc(
          q.options[q.answer]
        )}</span>
            </div>
            <p class="review-explain">${esc(q.explanation)}</p>
          </article>
        `;
      })
      .join("");
  }

  function animateScore(counts, elapsed) {
    cancelScoreAnim();
    const scoreEl = appEl.querySelector("#result-score");
    const gradeEl = appEl.querySelector("#result-grade");
    if (!scoreEl || !gradeEl || !effectsOn() || counts.correct === 0) return;

    const duration = 520;
    const start = performance.now();
    const timeLabel = formatDuration(elapsed);

    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      // ease-out cubic matching calm settle
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(counts.correct * eased);
      scoreEl.textContent = `${val}/${counts.total}`;
      gradeEl.textContent = `${formatGrade10(counts.correct * eased, counts.total)} điểm · ${timeLabel}`;
      if (t < 1) {
        scoreAnimFrame = requestAnimationFrame(step);
      } else {
        scoreAnimFrame = 0;
        scoreEl.textContent = `${counts.correct}/${counts.total}`;
        gradeEl.textContent = `${formatGrade10(counts.correct, counts.total)} điểm · ${timeLabel}`;
      }
    }

    scoreAnimFrame = requestAnimationFrame(step);
  }

  function renderResult(animate) {
    stopTimer();
    const s = state.session;
    if (!s) return renderHome(true);

    const counts = getSessionCounts(s);
    const elapsed = s.finishedAt ? s.finishedAt - s.startedAt : 0;
    const okPct = counts.total ? (counts.correct / counts.total) * 100 : 0;
    const errPct = counts.total ? (counts.wrong / counts.total) * 100 : 0;
    const skipPct = counts.total ? (counts.skipped / counts.total) * 100 : 0;

    const bySub = {
      history: { total: 0, correct: 0 },
      geo: { total: 0, correct: 0 }
    };
    const wrongIds = [];
    for (const item of s.items) {
      const q = BANK_BY_ID.get(item.id);
      bySub[q.subject].total++;
      const ans = s.answers[item.id];
      if (ans === q.answer) {
        bySub[q.subject].correct++;
      } else {
        wrongIds.push(item.id);
      }
    }

    const breakdownRows = [];
    if (bySub.history.total > 0) {
      breakdownRows.push(
        `<div class="breakdown-row"><span>Lịch sử</span><span class="breakdown-val">${bySub.history.correct}/${bySub.history.total} đúng · ${formatGrade10(
          bySub.history.correct,
          bySub.history.total
        )} điểm</span></div>`
      );
    }
    if (bySub.geo.total > 0) {
      breakdownRows.push(
        `<div class="breakdown-row"><span>Địa lí</span><span class="breakdown-val">${bySub.geo.correct}/${bySub.geo.total} đúng · ${formatGrade10(
          bySub.geo.correct,
          bySub.geo.total
        )} điểm</span></div>`
      );
    }

    appEl.innerHTML = `
      <main class="result-shell">
        <div class="result-container${animate ? " enter-stagger" : ""}">
          <section class="result-summary" aria-label="Kết quả bài làm">
            <div class="result-top">
              <div class="result-heading">
                <span class="result-kicker">Kết quả · ${esc(
                  s.subject === "review" ? "Ôn lại câu sai" : subjectTitle(s.subject)
                )}</span>
                <h1 class="result-score" id="result-score">${counts.correct}/${counts.total}</h1>
              </div>
              <span class="result-grade" id="result-grade">${formatGrade10(
                counts.correct,
                counts.total
              )} điểm · ${formatDuration(elapsed)}</span>
            </div>

            <div class="ratio-bar${animate ? " is-animating" : ""}" aria-hidden="true">
              ${okPct > 0 ? `<div class="ratio-seg ratio-ok" style="width:${okPct.toFixed(2)}%"></div>` : ""}
              ${errPct > 0 ? `<div class="ratio-seg ratio-err" style="width:${errPct.toFixed(2)}%"></div>` : ""}
              ${skipPct > 0 ? `<div class="ratio-seg ratio-skip" style="width:${skipPct.toFixed(2)}%"></div>` : ""}
            </div>

            <div class="result-metrics">
              <div class="metric">
                <span class="metric-label">Đúng</span>
                <span class="metric-val is-ok">${counts.correct}</span>
              </div>
              <div class="metric">
                <span class="metric-label">Sai</span>
                <span class="metric-val is-err">${counts.wrong}</span>
              </div>
              <div class="metric">
                <span class="metric-label">Bỏ qua</span>
                <span class="metric-val">${counts.skipped}</span>
              </div>
            </div>

            <div class="subject-breakdown">${breakdownRows.join("")}</div>

            <div class="result-actions">
              ${
                wrongIds.length > 0
                  ? `<button type="button" class="btn btn-primary" data-action="retry-wrong">${ICONS.rotate}<span>Làm lại ${wrongIds.length} câu sai</span></button>`
                  : `<button type="button" class="btn btn-primary" data-action="retry-all">${ICONS.rotate}<span>Làm lại bộ câu này</span></button>`
              }
              ${
                wrongIds.length > 0
                  ? `<button type="button" class="btn btn-secondary" data-action="retry-all">Làm lại toàn bộ</button>`
                  : ""
              }
              <button type="button" class="btn btn-secondary" data-action="home">Về trang chủ</button>
            </div>
          </section>

          <section class="review-section" aria-label="Xem lại đáp án">
            <div class="review-toolbar">
              <h2 class="review-title">Chi tiết đáp án</h2>
              <div class="filter-pills" role="tablist" aria-label="Lọc câu hỏi">
                <button type="button" role="tab" aria-selected="${
                  state.reviewFilter === "all"
                }" class="filter-pill${
      state.reviewFilter === "all" ? " is-active" : ""
    }" data-filter="all">Tất cả (${counts.total})</button>
                <button type="button" role="tab" aria-selected="${
                  state.reviewFilter === "wrong"
                }" class="filter-pill${
      state.reviewFilter === "wrong" ? " is-active" : ""
    }" data-filter="wrong">Chưa đúng (${wrongIds.length})</button>
                <button type="button" role="tab" aria-selected="${
                  state.reviewFilter === "correct"
                }" class="filter-pill${
      state.reviewFilter === "correct" ? " is-active" : ""
    }" data-filter="correct">Đúng (${counts.correct})</button>
              </div>
            </div>

            <div class="review-list${animate ? " is-entering" : ""}" id="review-list">${buildReviewListHTML(
      s,
      state.reviewFilter
    )}</div>
          </section>
        </div>
      </main>
    `;

    if (animate) {
      animateScore(counts, elapsed);
      if (counts.total && counts.correct / counts.total >= 0.5) launchConfetti();
    }

    const retryWrongBtn = appEl.querySelector('[data-action="retry-wrong"]');
    if (retryWrongBtn) {
      retryWrongBtn.addEventListener("click", () =>
        startSession({
          subject: "review",
          mode: "practice",
          shuffleQuestions: true,
          shuffleOptions: s.shuffleOptions,
          customIds: wrongIds
        })
      );
    }

    const retryAllBtn = appEl.querySelector('[data-action="retry-all"]');
    if (retryAllBtn) {
      retryAllBtn.addEventListener("click", () =>
        startSession({
          subject: s.subject === "review" ? "all" : s.subject,
          mode: s.mode,
          shuffleQuestions: s.shuffleQuestions,
          shuffleOptions: s.shuffleOptions,
          customIds: s.subject === "review" ? s.items.map((it) => it.id) : null
        })
      );
    }

    appEl.querySelector('[data-action="home"]').addEventListener("click", goHome);

    appEl.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.reviewFilter === btn.dataset.filter) return;
        state.reviewFilter = btn.dataset.filter;
        appEl.querySelectorAll("[data-filter]").forEach((b) => {
          const active = b.dataset.filter === state.reviewFilter;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", String(active));
        });
        const listEl = appEl.querySelector("#review-list");
        if (listEl) {
          listEl.innerHTML = buildReviewListHTML(s, state.reviewFilter);
          restartAnim(listEl, "is-entering");
        }
      });
    });
  }

  function render(animate = false) {
    if (state.view === "home") renderHome(animate);
    else if (state.view === "quiz") renderQuiz(animate);
    else renderResult(animate);
  }

  /* ---------- Ripple effect on press ---------- */
  const RIPPLE_SELECTOR =
    ".btn, .option, .seg-btn, .sheet-cell, .flag-btn, .sheet-toggle, .filter-pill, .toggle-row, .icon-btn";

  document.addEventListener("pointerdown", (e) => {
    if (!effectsOn()) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const raw = e.target;
    const target = raw && typeof raw.closest === "function" ? raw.closest(RIPPLE_SELECTOR) : null;
    if (!target || target.disabled) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const span = document.createElement("span");
    span.className = "ripple";
    span.style.width = `${size}px`;
    span.style.height = `${size}px`;
    span.style.left = `${e.clientX - rect.left - size / 2}px`;
    span.style.top = `${e.clientY - rect.top - size / 2}px`;
    span.addEventListener("animationend", () => span.remove());
    target.appendChild(span);
  });

  /* ---------- Keyboard shortcuts ---------- */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.modalOpen) {
      closeModal();
      return;
    }
    if (state.modalOpen) return;
    if (e.key === "Escape" && state.drawerOpen) {
      closeDrawer();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state.view === "home" && appEl.querySelector("#essay-panel:not([hidden])")) {
      if (e.key === "ArrowLeft") appEl.querySelector(".card-prev").click();
      else if (e.key === "ArrowRight") appEl.querySelector(".card-next").click();
      else return;
      e.preventDefault();
      return;
    }
    if (state.view !== "quiz" || !state.session || state.drawerOpen) return;

    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    const key = e.key.toLowerCase();
    const s = state.session;

    const idxMap = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
    if (Object.prototype.hasOwnProperty.call(idxMap, key)) {
      e.preventDefault();
      selectAnswer(idxMap[key]);
      return;
    }

    if (key === "f") {
      e.preventDefault();
      toggleFlag();
      return;
    }

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (s.index > 0) goToQuestion(s.index - 1);
      return;
    }

    if (e.key === "ArrowRight") {
      e.preventDefault();
      if (s.index < s.items.length - 1) goToQuestion(s.index + 1);
      return;
    }

    if (e.key === "Enter" && tag !== "BUTTON") {
      e.preventDefault();
      if (s.index < s.items.length - 1) goToQuestion(s.index + 1);
      else requestFinish();
    }
  });

  render(true);
})();
