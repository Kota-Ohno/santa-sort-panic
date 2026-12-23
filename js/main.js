import { SoundEngine } from "./audio.js";
import { GameRenderer } from "./renderer.js";
import { GameEngine } from "./game.js";
import { getShiftDateFlavor, GAME_URL, RANKS } from "./data.js";
import {
  fetchLeaderboard,
  submitLeaderboardScore,
  saveLocalRun,
  getLocalHistory,
  getSavedPlayerName,
  estimatePercentile,
} from "./leaderboard.js";

const canvas = document.getElementById("gameCanvas");
const muteBtn = document.getElementById("muteBtn");
const muteIcon = document.getElementById("muteIcon");

const titleOverlay = document.getElementById("titleOverlay");
const titleDateBadge = document.getElementById("titleDateBadge");
const titleBest = document.getElementById("titleBest");
const titleBestValue = document.getElementById("titleBestValue");
const startBtn = document.getElementById("startBtn");

const resultOverlay = document.getElementById("resultOverlay");
const resultDate = document.getElementById("resultDate");
const newRecordBadge = document.getElementById("newRecordBadge");
const resultRank = document.getElementById("resultRank");
const resultTitle = document.getElementById("resultTitle");
const resultScore = document.getElementById("resultScore");
const nextRankHint = document.getElementById("nextRankHint");
const resultBadges = document.getElementById("resultBadges");
const highlightText = document.getElementById("highlightText");
const statCorrect = document.getElementById("statCorrect");
const statMaxCombo = document.getElementById("statMaxCombo");
const statBombYeet = document.getElementById("statBombYeet");
const statMistakes = document.getElementById("statMistakes");
const retryBtn = document.getElementById("retryBtn");
const shareXBtn = document.getElementById("shareXBtn");
const saveCardBtn = document.getElementById("saveCardBtn");

const openRankingTitleBtn = document.getElementById("openRankingTitleBtn");
const openRankingResultBtn = document.getElementById("openRankingResultBtn");
const onlineRankStatus = document.getElementById("onlineRankStatus");
const submitRow = document.getElementById("submitRow");
const playerNameInput = document.getElementById("playerNameInput");
const submitScoreBtn = document.getElementById("submitScoreBtn");
const submitMessage = document.getElementById("submitMessage");

const leaderboardOverlay = document.getElementById("leaderboardOverlay");
const lbTitle = document.getElementById("lbTitle");
const lbSubtitle = document.getElementById("lbSubtitle");
const lbList = document.getElementById("lbList");
const lbFooterNote = document.getElementById("lbFooterNote");
const closeRankingBtn = document.getElementById("closeRankingBtn");

// Dynamic Dec 23 / 24 / 25+ date flavor!
const flavor = getShiftDateFlavor();
titleDateBadge.textContent = flavor.badge;
resultDate.textContent = flavor.resultDate;

const audio = new SoundEngine();
const renderer = new GameRenderer(canvas);
let lastSummary = null;
let resultLockUntil = 0;
let submittedThisRun = false;
let currentRankShareLabel = "";

playerNameInput.value = getSavedPlayerName();

function renderLeaderboardModal(data, highlightScore = null) {
  lbList.innerHTML = "";
  const medals = ["🥇", "🥈", "🥉"];

  if (data.mode === "online") {
    lbTitle.textContent = "🏆 全国サンタランキング TOP 10";
    lbSubtitle.textContent =
      data.totalPlayers > 0
        ? `🌐 オンライン集計中・登録 ${data.totalPlayers.toLocaleString()}件`
        : "🌐 まだ記録がありません。あなたが初代1位！";
    lbFooterNote.textContent = "※ 課金爆発ゼロのCloudflare Free枠・15秒キャッシュ・整合性チェック付き";

    if (data.entries.length === 0) {
      const empty = document.createElement("div");
      empty.className = "lb-empty";
      empty.textContent = "まだスコアが登録されていません。\n1回シフトをこなして初代1位を取ろう！";
      lbList.appendChild(empty);
      return;
    }

    data.entries.forEach((entry, i) => {
      const row = document.createElement("div");
      row.className = "lb-row";
      if (i === 0) row.classList.add("is-top1");
      if (highlightScore !== null && entry.score === highlightScore) row.classList.add("is-me");

      const pos = document.createElement("div");
      pos.className = "lb-pos";
      pos.textContent = medals[i] || String(i + 1);

      const nameWrap = document.createElement("div");
      nameWrap.className = "lb-name";
      nameWrap.textContent = entry.name;
      const meta = document.createElement("span");
      meta.className = "lb-meta";
      meta.textContent = `最大${entry.maxCombo}コンボ / 焼却${entry.bombYeet}`;
      nameWrap.appendChild(meta);

      const grade = document.createElement("span");
      grade.className = "lb-grade";
      grade.textContent = entry.rank;

      const scoreEl = document.createElement("strong");
      scoreEl.className = "lb-score";
      scoreEl.textContent = `${Number(entry.score).toLocaleString()}pt`;

      row.append(pos, nameWrap, grade, scoreEl);
      lbList.appendChild(row);
    });
    return;
  }

  // Fallback mode: Local Top 5 + calibrated rank borders
  lbTitle.textContent = "📡 自己ベスト TOP 5（オフライン表示）";
  lbSubtitle.textContent = "集計混雑中またはオフラインのため端末内の記録を表示中";
  lbFooterNote.textContent =
    "ランク目安: " + RANKS.filter((r) => r.min > 0).map((r) => `${r.grade} ${r.min.toLocaleString()}+`).join(" / ");

  const localList = data.localHistory || getLocalHistory();
  if (localList.length === 0) {
    const empty = document.createElement("div");
    empty.className = "lb-empty";
    empty.textContent = "まだ端末内の記録がありません。\nプレイするとベスト5が自動保存されます。";
    lbList.appendChild(empty);
    return;
  }

  localList.forEach((entry, i) => {
    const row = document.createElement("div");
    row.className = "lb-row";
    if (i === 0) row.classList.add("is-top1");

    const pos = document.createElement("div");
    pos.className = "lb-pos";
    pos.textContent = medals[i] || String(i + 1);

    const nameWrap = document.createElement("div");
    nameWrap.className = "lb-name";
    nameWrap.textContent = `自己記録 #${i + 1}`;
    const meta = document.createElement("span");
    meta.className = "lb-meta";
    meta.textContent = `最大${entry.maxCombo}コンボ / 推定上位 ${estimatePercentile(entry.score)}%`;
    nameWrap.appendChild(meta);

    const grade = document.createElement("span");
    grade.className = "lb-grade";
    grade.textContent = entry.rank;

    const scoreEl = document.createElement("strong");
    scoreEl.className = "lb-score";
    scoreEl.textContent = `${Number(entry.score).toLocaleString()}pt`;

    row.append(pos, nameWrap, grade, scoreEl);
    lbList.appendChild(row);
  });
}

async function openLeaderboard(score = null) {
  audio.playButton();
  leaderboardOverlay.classList.remove("hidden");
  lbTitle.textContent = "🏆 全国サンタランキング";
  lbSubtitle.textContent = "読み込み中…";
  lbList.innerHTML = "";
  const data = await fetchLeaderboard(score, 10);
  renderLeaderboardModal(data, score);
}

function closeLeaderboard() {
  leaderboardOverlay.classList.add("hidden");
}

function syncMuteUI() {
  muteIcon.textContent = audio.muted ? "🔇" : "🔊";
  muteBtn.setAttribute("aria-pressed", String(audio.muted));
}
syncMuteUI();

function updateTitleBest(best) {
  if (best > 0) {
    titleBest.classList.remove("hidden");
    titleBestValue.textContent = `${best.toLocaleString()} pt`;
  } else {
    titleBest.classList.add("hidden");
  }
}

function showResult(summary, skipLock = false) {
  lastSummary = summary;
  titleOverlay.classList.add("hidden");
  resultOverlay.classList.remove("hidden");

  resultRank.textContent = summary.rank.grade;
  resultRank.className = `rank-badge ${summary.rank.cls}`;
  resultTitle.textContent = summary.rank.title;
  resultScore.textContent = summary.score.toLocaleString();

  if (summary.isNewRecord && summary.score > 0) {
    newRecordBadge.classList.remove("hidden");
  } else {
    newRecordBadge.classList.add("hidden");
  }

  if (summary.rank.nextGrade) {
    nextRankHint.textContent = `あと ${summary.rank.pointsToNext.toLocaleString()}pt で ${summary.rank.nextGrade} ランク`;
  } else {
    nextRankHint.textContent = "👑 最高ランク到達！伝説のサンタ";
  }

  resultBadges.innerHTML = "";
  for (const b of summary.badges) {
    const span = document.createElement("span");
    span.className = "mini-badge";
    span.textContent = b;
    resultBadges.appendChild(span);
  }

  highlightText.textContent = summary.highlight;
  statCorrect.textContent = String(summary.stats.correct);
  statMaxCombo.textContent = String(summary.stats.maxCombo);
  statBombYeet.textContent = String(summary.stats.bombYeet);
  statMistakes.textContent = String(summary.stats.mistakes);

  shareXBtn.href = engine.buildShareURL(summary);
  updateTitleBest(summary.bestScore);

  // Reset ranking strip state & record local history (skip local save on ?shot=result preview)
  submittedThisRun = false;
  currentRankShareLabel = "";
  submitMessage.classList.add("hidden");
  submitMessage.classList.remove("error");
  submitMessage.textContent = "";
  submitRow.classList.remove("hidden");
  submitScoreBtn.disabled = summary.score < 100;
  submitScoreBtn.textContent = "🏆 登録";
  playerNameInput.value = getSavedPlayerName();

  if (!skipLock && summary.score > 0) {
    saveLocalRun(summary);
  }

  const pct = estimatePercentile(summary.score);
  onlineRankStatus.textContent = `📡 推定 全国上位 ${pct}%（集計中…）`;
  fetchLeaderboard(summary.score, 10).then((data) => {
    if (lastSummary !== summary) return;
    if (data.mode === "online" && data.yourRank != null) {
      if (data.totalPlayers > 0) {
        onlineRankStatus.textContent = `🌐 現在 全国 ${data.yourRank}位 相当（登録 ${data.totalPlayers}件）`;
        currentRankShareLabel = `全国${data.yourRank}位相当`;
      } else {
        onlineRankStatus.textContent = "🌐 初代1位のチャンス！（登録 0件）";
      }
      shareXBtn.href = engine.buildShareURL(summary, currentRankShareLabel);
    } else {
      onlineRankStatus.textContent = `📡 推定 全国上位 ${pct}%（オフライン保存済み）`;
      currentRankShareLabel = `推定上位${pct}%`;
      shareXBtn.href = engine.buildShareURL(summary, currentRankShareLabel);
    }
  });

  // Brief 0.85s accidental-skip guard so Space-mashing doesn't dismiss result!
  if (!skipLock) {
    resultLockUntil = performance.now() + 850;
    retryBtn.disabled = true;
    setTimeout(() => {
      retryBtn.disabled = false;
      if (
        engine.state.mode === "result" &&
        document.activeElement !== playerNameInput &&
        leaderboardOverlay.classList.contains("hidden")
      ) {
        retryBtn.focus({ preventScroll: true });
      }
    }, 850);
  } else {
    resultLockUntil = 0;
    retryBtn.disabled = false;
  }
}

const engine = new GameEngine(renderer, audio, {
  onResult: (summary) => showResult(summary, false),
  onStateChange: (mode) => {
    if (mode === "playing") {
      titleOverlay.classList.add("hidden");
      resultOverlay.classList.add("hidden");
    } else if (mode === "title") {
      titleOverlay.classList.remove("hidden");
      resultOverlay.classList.add("hidden");
    }
  },
});

updateTitleBest(engine.bestScore);

function handleResize() {
  renderer.resize(window.innerWidth, window.innerHeight);
  renderer.render(engine.state);
}
window.addEventListener("resize", handleResize);
handleResize();

// Pause cleanly when tab/app goes to background
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (engine.state.mode === "playing") {
      engine.setPaused(true);
    } else {
      audio.pauseBGM();
    }
  } else if (engine.state.mode === "playing") {
    lastTs = performance.now();
    engine.setPaused(false);
  }
});

// Buttons
muteBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  audio.toggleMute();
  syncMuteUI();
});

startBtn.addEventListener("click", () => {
  engine.startGame();
});

retryBtn.addEventListener("click", () => {
  if (performance.now() < resultLockUntil) return;
  engine.startGame();
});

saveCardBtn.addEventListener("click", async () => {
  if (!lastSummary) return;
  audio.playButton();
  const dataUrl = engine.generateResultCardDataURL(lastSummary);

  // Prefer native Web Share API with image file when supported (iOS/Android!)
  if (navigator.share && navigator.canShare) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], `santa-sort-${lastSummary.score}pt.png`, { type: "image/png" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          text: `【${lastSummary.rank.grade}】${lastSummary.rank.title} / ${lastSummary.score.toLocaleString()}pt #クセ強サンタ仕分け\n${GAME_URL}`,
        });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") {
        return;
      }
      // Share unsupported -> fall back to download
    }
  }

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `santa-sort-${lastSummary.score}pt.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
});

openRankingTitleBtn.addEventListener("click", () => {
  openLeaderboard(null);
});

openRankingResultBtn.addEventListener("click", () => {
  openLeaderboard(lastSummary ? lastSummary.score : null);
});

closeRankingBtn.addEventListener("click", closeLeaderboard);
leaderboardOverlay.addEventListener("click", (e) => {
  if (e.target === leaderboardOverlay) closeLeaderboard();
});

async function handleSubmitScore() {
  if (!lastSummary || submittedThisRun || lastSummary.score < 100) return;
  audio.playButton();
  submitScoreBtn.disabled = true;
  submitScoreBtn.textContent = "送信中…";
  submitMessage.classList.add("hidden");
  submitMessage.classList.remove("error");

  const res = await submitLeaderboardScore({
    name: playerNameInput.value,
    score: lastSummary.score,
    correct: lastSummary.stats.correct,
    maxCombo: lastSummary.stats.maxCombo,
    bombYeet: lastSummary.stats.bombYeet,
  });

  if (res.ok) {
    submittedThisRun = true;
    submitRow.classList.add("hidden");
    onlineRankStatus.textContent = `🌐 全国 ${res.yourRank}位 / ${res.totalPlayers}件`;
    currentRankShareLabel = `全国${res.yourRank}位`;
    shareXBtn.href = engine.buildShareURL(lastSummary, currentRankShareLabel);
    submitMessage.textContent = `✅ 「${res.name}」で全国 ${res.yourRank}位に刻んだ！`;
    submitMessage.classList.remove("hidden");
    return;
  }

  submitScoreBtn.disabled = false;
  submitScoreBtn.textContent = "🏆 登録";
  submitMessage.textContent = res.error || "登録できませんでした";
  submitMessage.classList.add("error");
  submitMessage.classList.remove("hidden");
}

submitScoreBtn.addEventListener("click", handleSubmitScore);
playerNameInput.addEventListener("keydown", (e) => {
  e.stopPropagation();
  if (e.key === "Enter") {
    e.preventDefault();
    handleSubmitScore();
  }
});

// Pointer Events ONLY (prevents touch+mouse double firing on mobile)
let activePointerId = null;
let dragStart = null;

function hitTest(x, y, rect) {
  return x >= rect.hitX && x <= rect.hitX + rect.hitW && y >= rect.hitY && y <= rect.hitY + rect.hitH;
}

// Pick destination closest in angle from the front card to each target!
function pickTargetByAngle(dx, dy) {
  const L = renderer.layout;
  const originX = L.activeX;
  const originY = L.belt.cy;
  const targets = [
    { id: "bomb", x: L.chute.cx, y: L.chute.cy },
    { id: "left", x: L.sacks.left.cx, y: L.sacks.left.cy },
    { id: "center", x: L.sacks.center.cx, y: L.sacks.center.cy },
    { id: "right", x: L.sacks.right.cx, y: L.sacks.right.cy },
  ];
  const dragAngle = Math.atan2(dy, dx);
  let best = "center";
  let bestDiff = Infinity;
  for (const t of targets) {
    const tAngle = Math.atan2(t.y - originY, t.x - originX);
    let diff = Math.abs(dragAngle - tAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < bestDiff) {
      bestDiff = diff;
      best = t.id;
    }
  }
  return best;
}

canvas.addEventListener("pointerdown", (e) => {
  if (engine.state.mode !== "playing") return;
  audio.unlock();

  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const L = renderer.layout;

  // Direct tap on incinerator chute
  if (hitTest(x, y, L.chute)) {
    engine.sortFront("bomb");
    return;
  }

  // Direct tap on any of the 3 kid sacks
  for (const id of ["left", "center", "right"]) {
    if (hitTest(x, y, L.sacks[id])) {
      engine.sortFront(id);
      return;
    }
  }

  // Drag/flick or tap on front card / conveyor zone
  const frontItem = engine.state.queue[0];
  if (frontItem && y >= L.belt.y - 24 && y <= L.belt.y + L.belt.h + 24) {
    activePointerId = e.pointerId;
    dragStart = { x, y, t: performance.now(), isBomb: frontItem.category === "bomb" };
    engine.state.drag = { dx: 0, dy: 0 };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {}
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (activePointerId !== e.pointerId || !dragStart) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const dx = x - dragStart.x;
  const dy = y - dragStart.y;
  engine.state.drag = { dx, dy };
});

canvas.addEventListener("pointerup", (e) => {
  if (activePointerId !== e.pointerId || !dragStart) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const dx = x - dragStart.x;
  const dy = y - dragStart.y;
  const dist = Math.hypot(dx, dy);
  const L = renderer.layout;

  let handled = false;
  if (engine.state.mode === "playing") {
    // 1. If dropped DIRECTLY inside chute or any sack hitbox, send there!
    if (hitTest(x, y, L.chute)) {
      engine.sortFront("bomb");
      handled = true;
    } else {
      for (const id of ["left", "center", "right"]) {
        if (hitTest(x, y, L.sacks[id])) {
          engine.sortFront(id);
          handled = true;
          break;
        }
      }
    }

    // 2. Otherwise if flicked far enough, pick destination by CLOSEST angle!
    if (!handled && dist >= 40) {
      const target = pickTargetByAngle(dx, dy);
      engine.sortFront(target);
      handled = true;
    }

    // 3. Simple short tap on a card: burn if bomb, jiggle + highlight matching sack if gift!
    if (!handled && dist < 24) {
      if (dragStart.isBomb) {
        const front = engine.state.queue[0];
        if (front && front.category === "bomb") {
          engine.sortFront("bomb");
        }
      } else {
        engine.jiggleFrontHint();
      }
    }
  }

  engine.state.drag = null;
  dragStart = null;
  activePointerId = null;
});

// NEVER throw a bomb on pointercancel!
canvas.addEventListener("pointercancel", (e) => {
  if (activePointerId !== e.pointerId) return;
  engine.state.drag = null;
  dragStart = null;
  activePointerId = null;
});

// Keyboard controls
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();

  // Close leaderboard modal with Escape
  if (!leaderboardOverlay.classList.contains("hidden")) {
    if (key === "escape") {
      e.preventDefault();
      closeLeaderboard();
    }
    return;
  }

  // Never hijack typing in inputs!
  const tag = document.activeElement && document.activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;

  if (e.repeat) return;

  if (engine.state.mode === "title" || engine.state.mode === "result") {
    // Respect accidental-skip guard on result screen
    if (engine.state.mode === "result" && performance.now() < resultLockUntil) {
      e.preventDefault();
      return;
    }
    // Don't hijack Enter/Space when focused on interactive share/save/mute/ranking controls
    if (tag === "A" || (tag === "BUTTON" && document.activeElement !== startBtn && document.activeElement !== retryBtn)) {
      return;
    }
    if (key === "enter" || key === " ") {
      e.preventDefault();
      engine.startGame();
    }
    return;
  }

  if (engine.state.mode !== "playing") return;

  if (key === "arrowleft" || key === "a" || key === "1") {
    e.preventDefault();
    engine.sortFront("left");
  } else if (key === "arrowdown" || key === "s" || key === "2") {
    e.preventDefault();
    engine.sortFront("center");
  } else if (key === "arrowright" || key === "d" || key === "3") {
    e.preventDefault();
    engine.sortFront("right");
  } else if (key === "arrowup" || key === "w" || key === " ") {
    e.preventDefault();
    engine.sortFront("bomb");
  } else if (key === "m") {
    audio.toggleMute();
    syncMuteUI();
  }
});

// Real-time RAF loop + deterministic screenshot hook
let lastTs = performance.now();
const params = new URLSearchParams(window.location.search);
const shotParam = params.get("shot");

if (shotParam) {
  const shotSummary = engine.setupShot(shotParam);
  if (shotParam === "title") {
    titleOverlay.classList.remove("hidden");
    resultOverlay.classList.add("hidden");
    updateTitleBest(10420);
  } else if (shotParam === "result" && shotSummary) {
    showResult(shotSummary, true);
  } else {
    titleOverlay.classList.add("hidden");
    resultOverlay.classList.add("hidden");
  }
  if (shotParam === "ogp") {
    muteBtn.classList.add("hidden");
  }
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => renderer.render(engine.state));
  }
} else {
  function loop(ts) {
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    engine.update(dt);
    renderer.render(engine.state);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}
