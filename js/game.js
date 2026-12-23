import {
  GAME_DURATION,
  FEVER_THRESHOLD,
  FEVER_DURATION,
  MAX_QUEUE,
  GAME_URL,
  KIDS,
  KID_ORDER,
  ITEMS,
  BOMBS,
  FEVER_QUIPS,
  getRankInfo,
  getSpecialBadges,
  getShiftDateFlavor,
} from "./data.js";
import { roundRectPath } from "./renderer.js";

const BEST_KEY = "santa_sort_best_v1";

function randChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class GameEngine {
  constructor(renderer, audio, callbacks = {}) {
    this.renderer = renderer;
    this.audio = audio;
    this.callbacks = callbacks;

    this.uidSeq = 1;
    this.bestScore = 0;
    try {
      this.bestScore = parseInt(localStorage.getItem(BEST_KEY) || "0", 10) || 0;
    } catch {
      this.bestScore = 0;
    }

    this.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this.state = this._createInitialState("title");
    this._seedAmbientQueue();
    this._initAmbientKidLines();
  }

  _createInitialState(mode) {
    return {
      mode, // "title" | "playing" | "result"
      paused: false,
      time: 0,
      elapsed: 0,
      timeLeft: GAME_DURATION,
      score: 0,
      displayScore: 0,
      combo: 0,
      feverTimer: 0,
      feverFlash: 0,
      hitstop: 0,
      shakeMag: 0,
      shakeX: 0,
      shakeY: 0,
      spawnTimer: 0.4,
      lastCountdownSec: 11,
      queue: [],
      flying: [],
      particles: [],
      popups: [],
      drag: null,
      santaThrowTimer: 0,
      santaThrowDir: "center",
      santaSpeech: "",
      santaSpeechTimer: 0,
      chuteBounceTimer: 0,
      frontJiggleTimer: 0,
      hintSack: null,
      hintSackTimer: 0,
      kidReact: {
        left: { mood: "idle", timer: 0, text: "" },
        center: { mood: "idle", timer: 0, text: "" },
        right: { mood: "idle", timer: 0, text: "" },
      },
      stats: {
        correct: 0,
        mistakes: 0,
        maxCombo: 0,
        bombYeet: 0,
        bombHits: 0,
        feverCount: 0,
        goldCaught: 0,
        overflows: 0,
        totalActions: 0,
      },
      highlights: [], // { item, kidId, text, priority }
      lastCat: null,
      sameCatStreak: 0,
      showHudInShot: false,
      isOgpShot: false,
      frozen: false,
      reducedMotion: this.reducedMotion,
    };
  }

  _seedAmbientQueue() {
    const L = this.renderer.layout;
    this.state.queue = [];
    for (let i = 0; i < 4; i++) {
      const item = this._pickRandomGift(false, false);
      this.state.queue.push({
        ...item,
        uid: this.uidSeq++,
        x: L.activeX + i * L.cardSpacing,
        isGold: false,
        isMystery: false,
      });
    }
  }

  _initAmbientKidLines() {
    for (const id of KID_ORDER) {
      this.state.kidReact[id] = {
        mood: "idle",
        timer: 2.5,
        text: randChoice(KIDS[id].idleLines),
      };
    }
  }

  _pickRandomGift(allowGold = false, allowMystery = false) {
    let candidates = ITEMS;
    if (this.state.sameCatStreak >= 2 && this.state.lastCat) {
      candidates = ITEMS.filter((it) => it.category !== this.state.lastCat);
    }
    const chosen = randChoice(candidates);
    if (chosen.category === this.state.lastCat) {
      this.state.sameCatStreak++;
    } else {
      this.state.lastCat = chosen.category;
      this.state.sameCatStreak = 1;
    }
    return {
      ...chosen,
      isGold: allowGold && Math.random() < 0.36,
      isMystery: allowMystery && Math.random() < 0.16,
    };
  }

  _pickNextItem() {
    const e = this.state.elapsed;
    let bombChance = 0;
    let allowGold = false;
    let allowMystery = false;

    if (e < 15) {
      bombChance = 0;
    } else if (e < 32) {
      bombChance = 0.18;
    } else if (e < 50) {
      bombChance = 0.22;
      allowMystery = true;
    } else {
      // Final 10s rush!
      bombChance = 0.2;
      allowGold = true;
      allowMystery = true;
    }

    const last = this.state.queue[this.state.queue.length - 1];
    const prevWasBomb = last && last.category === "bomb";

    if (!prevWasBomb && Math.random() < bombChance) {
      const bomb = randChoice(BOMBS);
      return { ...bomb, isGold: false, isMystery: false };
    }
    return this._pickRandomGift(allowGold, allowMystery);
  }

  _spawnInterval() {
    const e = this.state.elapsed;
    if (e < 12) return 1.5;
    if (e < 25) return 1.2;
    if (e < 40) return 0.96;
    if (e < 50) return 0.82;
    return 0.7;
  }

  _announceFrontItem() {
    const front = this.state.queue[0];
    if (!front) return;
    // Santa delivers his punchline BEFORE the player throws (ボケ -> ツッコミ!)
    if (this.state.feverTimer > 0) {
      this._setSantaSpeech(randChoice(FEVER_QUIPS), 0.95);
    } else {
      this._setSantaSpeech(front.santaQuip, 1.45);
    }
  }

  startGame() {
    this.audio.unlock();
    this.audio.playButton();
    this.state = this._createInitialState("playing");

    const L = this.renderer.layout;
    for (let i = 0; i < 3; i++) {
      const item = this._pickRandomGift(false, false);
      this.state.queue.push({
        ...item,
        uid: this.uidSeq++,
        x: L.activeX + i * L.cardSpacing,
        isGold: false,
        isMystery: false,
      });
    }
    this._announceFrontItem();
    this.state.spawnTimer = 1.25;
    this.audio.startBGM("play");
    if (this.callbacks.onStateChange) this.callbacks.onStateChange("playing");
  }

  setPaused(paused) {
    this.state.paused = Boolean(paused);
    if (this.state.paused) {
      this.audio.pauseBGM();
    } else if (this.state.mode === "playing") {
      this.audio.resumeBGM();
    }
  }

  jiggleFrontHint() {
    const front = this.state.queue[0];
    if (!front || this.state.mode !== "playing") return;
    this.state.frontJiggleTimer = 0.22;
    if (front.category !== "bomb") {
      this.state.hintSack = front.category;
      this.state.hintSackTimer = 0.35;
    }
    this.audio.playButton();
  }

  finishGame() {
    this.state.mode = "result";
    this.state.feverTimer = 0; // stop rainbow background behind result card
    this.state.feverFlash = 0;
    this.audio.stopBGM();

    // Flush any in-flight scoring immediately (already tallied in sortFront)
    const finalScore = Math.round(this.state.score);
    const isNewRecord = finalScore > this.bestScore;
    if (isNewRecord) {
      this.bestScore = finalScore;
      try {
        localStorage.setItem(BEST_KEY, String(finalScore));
      } catch {}
    }

    const rank = getRankInfo(finalScore);
    const badges = getSpecialBadges(this.state.stats);
    const bestHighlight = this._pickHighlight();

    this.audio.playResult(rank.grade);

    const summary = {
      score: finalScore,
      bestScore: this.bestScore,
      isNewRecord,
      rank,
      badges,
      stats: { ...this.state.stats },
      highlight: bestHighlight.text,
      highlightItem: bestHighlight.item || null,
      highlightMood: bestHighlight.mood || "happy",
    };

    if (this.callbacks.onResult) this.callbacks.onResult(summary);
    if (this.callbacks.onStateChange) this.callbacks.onStateChange("result");
    return summary;
  }

  _pickHighlight() {
    if (this.state.highlights.length === 0) {
      return { text: "今回は静かにシフトを終えた…", item: ITEMS[0], mood: "idle" };
    }
    const sorted = [...this.state.highlights].sort((a, b) => b.priority - a.priority);
    return sorted[0];
  }

  update(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    const s = this.state;

    if (s.frozen || s.paused) return;

    s.time += dt;
    this.renderer.updateSnow(dt, s.mode === "playing" && s.feverTimer > 0);

    if (s.hitstop > 0) {
      s.hitstop -= dt;
      this._updateShake(dt);
      return;
    }

    s.displayScore += (s.score - s.displayScore) * Math.min(1, dt * 15);

    if (s.feverFlash > 0) s.feverFlash = Math.max(0, s.feverFlash - dt * 2.4);
    if (s.santaThrowTimer > 0) s.santaThrowTimer = Math.max(0, s.santaThrowTimer - dt);
    if (s.santaSpeechTimer > 0) s.santaSpeechTimer = Math.max(0, s.santaSpeechTimer - dt);
    if (s.chuteBounceTimer > 0) s.chuteBounceTimer = Math.max(0, s.chuteBounceTimer - dt);
    if (s.frontJiggleTimer > 0) s.frontJiggleTimer = Math.max(0, s.frontJiggleTimer - dt);
    if (s.hintSackTimer > 0) s.hintSackTimer = Math.max(0, s.hintSackTimer - dt);

    for (const id of KID_ORDER) {
      if (s.kidReact[id].timer > 0) {
        s.kidReact[id].timer = Math.max(0, s.kidReact[id].timer - dt);
        if (s.kidReact[id].timer === 0) s.kidReact[id].mood = "idle";
      }
    }

    this._updateShake(dt);
    this._updateFlying(dt);
    this._updateParticles(dt);
    this._updatePopups(dt);

    if (s.mode !== "playing") {
      const L = this.renderer.layout;
      s.queue.forEach((it, idx) => {
        const targetX = L.activeX + idx * L.cardSpacing;
        it.x += (targetX - it.x) * Math.min(1, dt * 8);
      });
      return;
    }

    s.elapsed += dt;
    s.timeLeft = Math.max(0, GAME_DURATION - s.elapsed);

    const ceilSec = Math.ceil(s.timeLeft);
    if (ceilSec <= 10 && ceilSec > 0 && ceilSec < s.lastCountdownSec) {
      s.lastCountdownSec = ceilSec;
      this.audio.playCountdownTick(ceilSec <= 3);
      if (s.feverTimer <= 0) {
        this.audio.setBGMMode("rush");
      }
    }

    if (s.feverTimer > 0) {
      s.feverTimer = Math.max(0, s.feverTimer - dt);
      if (s.feverTimer === 0) {
        this.audio.setBGMMode(s.timeLeft <= 10 ? "rush" : "play");
      }
    }

    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0 || (s.feverTimer <= 0 && s.queue.length < 2)) {
      this._spawnItem();
      s.spawnTimer = s.feverTimer > 0 ? Math.min(0.45, this._spawnInterval()) : this._spawnInterval();
    }

    const L = this.renderer.layout;
    for (let i = 0; i < s.queue.length; i++) {
      const it = s.queue[i];
      const targetX = L.activeX + i * L.cardSpacing;
      it.x += (targetX - it.x) * Math.min(1, dt * 12);
    }

    if (s.timeLeft <= 0) {
      this.finishGame();
    }
  }

  _spawnItem() {
    const L = this.renderer.layout;
    const s = this.state;

    if (s.queue.length >= MAX_QUEUE) {
      const dropped = s.queue.shift();
      s.combo = 0;
      s.stats.mistakes++;
      s.stats.overflows++;
      this.audio.playWrong();
      this._addShake(7);
      this._spawnPopup(L.activeX, L.belt.y - 18, "見逃し!", "#f87171", 22);
      this._spawnParticles(L.activeX, L.belt.cy, "#f87171", 10);
      this._setSantaSpeech("落としたぞ!!", 1.1);
      s.highlights.push({
        text: `「${dropped.name}」をコンベアから落として闇に消した`,
        item: dropped,
        mood: "bad",
        priority: 30,
      });
    }

    const next = this._pickNextItem();
    s.queue.push({
      ...next,
      uid: this.uidSeq++,
      x: Math.max(L.belt.x + L.belt.w + 40, L.activeX + s.queue.length * L.cardSpacing + 60),
    });
  }

  sortFront(target) {
    const s = this.state;
    if (s.mode !== "playing" || s.paused || s.queue.length === 0) return false;

    const L = this.renderer.layout;
    const item = s.queue.shift();
    s.stats.totalActions++;
    s.santaThrowTimer = 0.2;
    s.santaThrowDir = target === "bomb" ? "up" : target;
    this.audio.playThrow();

    const fever = s.feverTimer > 0;
    // Keep normal play instantaneously filled; during FEVER cap refill pace so blind mashing can't print infinite items
    if (!fever && s.queue.length < 2) {
      this._spawnItem();
      s.spawnTimer = this._spawnInterval() * 0.85;
    } else if (fever && s.queue.length === 0 && s.spawnTimer > 0.32) {
      s.spawnTimer = 0.32;
    }

    // Immediate next Santa quip (ボケ before the next throw!)
    this._announceFrontItem();

    const sx = L.activeX;
    const sy = L.belt.cy;
    const isBombItem = item.category === "bomb";

    // Score & stats computed IMMEDIATELY so rapid mashing is 100% accurate;
    // audiovisual impact fires cleanly on landing (~0.13s)!
    const tierMult = Math.min(2.0, 1 + Math.floor(s.combo / 10) * 0.25);

    if (target === "bomb") {
      const tx = L.chute.cx;
      const ty = L.chute.cy;

      if (isBombItem) {
        if (!fever) s.combo++;
        s.stats.bombYeet++;
        s.stats.correct++;
        if (s.combo > s.stats.maxCombo) s.stats.maxCombo = s.combo;
        const gain = Math.round((fever ? 300 : 240) * tierMult);
        s.score += gain;
        const triggeredFever = fever ? false : this._checkFeverTrigger();

        s.highlights.push({
          text: `「${item.name}」を焼却炉にシュートして証拠隠滅！`,
          item,
          mood: "happy",
          // Capped at 75 so hilarious kid misdeliveries always shine!
          priority: Math.min(75, 58 + s.combo * 0.5),
        });

        this._addFlying(item, sx, sy, tx, ty, 82, 10, () => {
          s.chuteBounceTimer = 0.25;
          this.audio.playBombYeet();
          s.hitstop = 0.042;
          this._addShake(9);
          this._spawnParticles(tx, ty, "#f97316", 18);
          this._spawnParticles(tx, ty, "#fde047", 10);
          this._spawnPopup(tx, ty - 28, `${item.yeetQuip} +${gain}`, "#fde047", 21);
          if (triggeredFever) this._showFeverBurst();
        });
      } else {
        s.combo = 0;
        s.stats.mistakes++;
        s.highlights.push({
          text: `「${item.name}」を間違えて焼却炉にブチ込んだ`,
          item,
          mood: "bad",
          priority: 68,
        });
        this._addFlying(item, sx, sy, tx, ty, 80, 8, () => {
          s.chuteBounceTimer = 0.2;
          this.audio.playWrong();
          this._addShake(6);
          this._spawnParticles(tx, ty, "#94a3b8", 12);
          this._spawnPopup(tx, ty - 24, "間違えて燃やした!", "#fca5a5", 20);
        });
      }
      return true;
    }

    // Target is one of the 3 kid sacks
    const sack = L.sacks[target];
    const kid = KIDS[target];
    const tx = sack.cx;
    const ty = sack.y + 30;

    if (isBombItem) {
      if (fever) {
        // TRUE 全肯定 FEVER: kids still cheer bombs, without combo-inflation spam!
        s.stats.correct++;
        const gain = Math.round(200 * tierMult);
        s.score += gain;
        const line = item.feverGood || "なんか嬉しい!!";
        s.highlights.push({
          text: `${kid.name}に「${item.name}」を投げたら「${line}」と大喜びされた`,
          item,
          mood: "happy",
          priority: 95,
        });
        this._addFlying(item, sx, sy, tx, ty, 70, target === "left" ? -10 : 10, () => {
          this.audio.playCorrect(s.combo, true);
          s.hitstop = 0.04;
          this._addShake(10);
          this._spawnParticles(tx, ty, "#facc15", 20);
          this._spawnPopup(tx, ty - 54, `全肯定! +${gain}`, "#fde047", 24);
          this._setKidReact(target, "happy", line);
        });
        return true;
      }

      // Normal play: hilarious bomb misdelivery!
      s.combo = 0;
      s.stats.mistakes++;
      s.stats.bombHits++;
      s.score = Math.max(0, s.score - 120);
      const templates = [
        `${kid.name}に「${item.name}」を笑顔で誤配した`,
        `${kid.name}「${item.kidBad}」（${item.name}が着弾）`,
      ];
      s.highlights.push({
        text: randChoice(templates),
        item,
        mood: "bad",
        priority: 100, // #1 funniest highlight!
      });
      this._addFlying(item, sx, sy, tx, ty, 70, target === "left" ? -10 : 10, () => {
        this.audio.playWrong();
        s.hitstop = 0.055;
        this._addShake(13);
        this._spawnParticles(tx, ty, "#ef4444", 22);
        this._spawnPopup(tx, ty - 54, `${item.name}着弾! -120`, "#ef4444", 21);
        this._setKidReact(target, "bad", item.kidBad);
      });
      return true;
    }

    const isExactMatch = item.category === target;
    const isCorrect = isExactMatch || fever;
    if (isCorrect) {
      if (!fever) s.combo++;
      s.stats.correct++;
      if (s.combo > s.stats.maxCombo) s.stats.maxCombo = s.combo;

      // Exact match gets full x2 FEVER bonus; blind mismatch still succeeds (全肯定) at a modest score!
      const base = isExactMatch ? 120 : 60;
      const feverMult = fever && isExactMatch ? 2 : 1;
      const goldMult = item.isGold ? 2 : 1;
      const gain = Math.round(base * tierMult * feverMult * goldMult);
      s.score += gain;
      if (item.isGold) s.stats.goldCaught++;

      const triggeredFever = fever ? false : this._checkFeverTrigger();
      const reactLine = fever && !isExactMatch ? "無理やり嬉しい!" : item.kidGood;

      s.highlights.push({
        text: `${kid.name}に「${item.name}」→ ${reactLine}`,
        item,
        mood: "happy",
        priority: item.isGold ? 84 : fever && !isExactMatch ? 79 : 45,
      });

      this._addFlying(item, sx, sy, tx, ty, 68, target === "left" ? -10 : 10, () => {
        this.audio.playCorrect(s.combo, item.isGold);
        s.hitstop = item.isGold ? 0.04 : 0.022;
        this._addShake(item.isGold ? 8 : Math.min(7, 2.5 + s.combo * 0.16));
        this._spawnParticles(tx, ty, item.isGold ? "#facc15" : kid.colorLight, item.isGold ? 20 : 12);
        const label = item.isGold
          ? `★2倍! +${gain}`
          : fever && !isExactMatch
          ? `${randChoice(FEVER_QUIPS)} +${gain}`
          : `+${gain}`;
        this._spawnPopup(tx, ty - 58, label, item.isGold || fever ? "#fde047" : "#ffffff", item.isGold ? 25 : 22);
        this._setKidReact(target, "happy", reactLine);
        if (triggeredFever) this._showFeverBurst();
      });
    } else {
      s.combo = 0;
      s.stats.mistakes++;
      s.highlights.push({
        text: `${kid.name}に「${item.name}」を渡して「${item.kidBad}」と怒られた`,
        item,
        mood: "bad",
        priority: 86,
      });
      this._addFlying(item, sx, sy, tx, ty, 68, target === "left" ? -10 : 10, () => {
        this.audio.playWrong();
        s.hitstop = 0.032;
        this._addShake(8);
        this._spawnParticles(tx, ty, "#94a3b8", 11);
        this._spawnPopup(tx, ty - 52, "チガウ!", "#fca5a5", 22);
        this._setKidReact(target, "bad", item.kidBad);
      });
    }

    return true;
  }

  _checkFeverTrigger() {
    const s = this.state;
    if (s.feverTimer <= 0 && s.combo > 0 && s.combo % FEVER_THRESHOLD === 0) {
      s.feverTimer = FEVER_DURATION;
      s.stats.feverCount++;
      this.audio.setBGMMode("fever");
      return true;
    }
    return false;
  }

  _showFeverBurst() {
    const s = this.state;
    s.feverFlash = 1.0;
    this.audio.playFeverStart();
    this._addShake(11);
    const L = this.renderer.layout;
    this._spawnPopup(L.w / 2, L.belt.y - 26, "🪩 無理やり全肯定 FEVER x2!", "#fde047", L.isMobile ? 22 : 30);
    this._setSantaSpeech("爆弾すらOK! 投げまくれ!", 1.5);
  }

  _setSantaSpeech(text, duration = 1.25) {
    this.state.santaSpeech = text;
    this.state.santaSpeechTimer = duration;
  }

  _setKidReact(id, mood, text) {
    this.state.kidReact[id] = { mood, timer: 0.9, text };
  }

  _addFlying(item, sx, sy, tx, ty, arcH, spin, onLand = null) {
    this.state.flying.push({ item, sx, sy, tx, ty, arcH, spin, t: 0, onLand, landed: false });
  }

  _spawnParticles(x, y, color, count) {
    if (this.state.reducedMotion) count = Math.ceil(count * 0.4);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 240;
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 3 + Math.random() * 5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        shape: Math.random() < 0.4 ? "star" : "circle",
      });
    }
  }

  _spawnPopup(x, y, text, color, size = 24) {
    // Nudge upward if another fresh popup is close so rapid throws stay legible!
    let adjustedY = y;
    for (const p of this.state.popups) {
      if (Math.abs(p.x - x) < 110 && Math.abs(p.y - adjustedY) < 28) {
        adjustedY -= 30;
      }
    }
    this.state.popups.push({
      x,
      y: adjustedY,
      text,
      color,
      size,
      life: 0.78,
      maxLife: 0.78,
      scale: 1.22,
    });
  }

  _addShake(mag) {
    if (this.state.reducedMotion) return;
    this.state.shakeMag = Math.min(16, Math.max(this.state.shakeMag, mag));
  }

  _updateShake(dt) {
    const s = this.state;
    if (s.shakeMag > 0.2) {
      s.shakeX = (Math.random() - 0.5) * 2 * s.shakeMag;
      s.shakeY = (Math.random() - 0.5) * 2 * s.shakeMag;
      s.shakeMag *= Math.pow(0.002, dt);
    } else {
      s.shakeMag = 0;
      s.shakeX = 0;
      s.shakeY = 0;
    }
  }

  _updateFlying(dt) {
    const s = this.state;
    for (let i = s.flying.length - 1; i >= 0; i--) {
      const f = s.flying[i];
      // Fast snappy 0.13s flight (~7.6x/sec)
      f.t += dt * 7.6;
      if (f.t >= 1) {
        if (!f.landed && f.onLand) {
          f.landed = true;
          f.onLand();
        }
        s.flying.splice(i, 1);
      }
    }
  }

  _updateParticles(dt) {
    const s = this.state;
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const p = s.particles[i];
      p.life -= dt;
      p.vy += 420 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) s.particles.splice(i, 1);
    }
  }

  _updatePopups(dt) {
    const s = this.state;
    for (let i = s.popups.length - 1; i >= 0; i--) {
      const p = s.popups[i];
      p.life -= dt;
      p.y -= 50 * dt;
      p.scale = Math.max(1, (p.scale || 1) - dt * 1.5);
      if (p.life <= 0) s.popups.splice(i, 1);
    }
  }

  // Deterministic screenshot hook (?shot=title|play|bomb|fever|result|ogp)
  setupShot(shotName) {
    const L = this.renderer.layout;
    this.state = this._createInitialState(
      shotName === "result" ? "result" : shotName === "title" ? "title" : "playing"
    );
    this.state.frozen = true;
    this.state.time = 3.2;

    if (shotName === "ogp") {
      this.state.isOgpShot = true;
      this.renderer.render(this.state);
      return null;
    }

    if (shotName === "title") {
      this._seedAmbientQueue();
      this._initAmbientKidLines();
      this.renderer.render(this.state);
      return null;
    }

    if (shotName === "play") {
      this.state.showHudInShot = true;
      this.state.timeLeft = 42.4;
      this.state.elapsed = 17.6;
      this.state.score = 3420;
      this.state.displayScore = 3420;
      this.state.combo = 7;
      this.state.stats.correct = 14;
      this.state.stats.totalActions = 14;
      this.state.santaSpeech = "中身は夢だ!";
      this.state.santaSpeechTimer = 2;
      this.state.queue = [
        { ...ITEMS[0], uid: 1, x: L.activeX, isGold: false },
        { ...ITEMS[13], uid: 2, x: L.activeX + L.cardSpacing, isGold: false },
        { ...ITEMS[24], uid: 3, x: L.activeX + L.cardSpacing * 2, isGold: false },
        { ...BOMBS[3], uid: 4, x: L.activeX + L.cardSpacing * 3, isGold: false },
      ];
      this.state.kidReact.left = { mood: "happy", timer: 0.9, text: "箱だけで優勝!" };
      this._addFlying(ITEMS[25], L.activeX, L.belt.cy, L.sacks.right.cx, L.sacks.right.y, 70, 8);
      this.state.flying[0].t = 0.42;
      this._spawnPopup(L.sacks.left.cx, L.sacks.left.y - 98, "+190", "#fde047", 26);
      this._spawnParticles(L.sacks.left.cx, L.sacks.left.y + 10, "#7dd3fc", 16);
      this.renderer.render(this.state);
      return null;
    }

    if (shotName === "bomb") {
      this.state.showHudInShot = true;
      this.state.timeLeft = 24.8;
      this.state.elapsed = 35.2;
      this.state.score = 5280;
      this.state.displayScore = 5280;
      this.state.combo = 9;
      this.state.stats.totalActions = 22;
      this.state.santaSpeech = "見なかった事に!";
      this.state.santaSpeechTimer = 2;
      this.state.queue = [
        { ...BOMBS[0], uid: 11, x: L.activeX, isGold: false },
        { ...ITEMS[14], uid: 12, x: L.activeX + L.cardSpacing, isGold: false },
        { ...ITEMS[30], uid: 13, x: L.activeX + L.cardSpacing * 2, isGold: false, isMystery: true },
      ];
      this.state.kidReact.center = { mood: "bad", timer: 0.9, text: "燃やせ燃やせ!!" };
      this._spawnPopup(L.chute.cx, L.chute.y - 20, "🔥 今すぐ燃やす!", "#fef08a", 21);
      this.renderer.render(this.state);
      return null;
    }

    if (shotName === "fever") {
      this.state.showHudInShot = true;
      this.state.timeLeft = 8.4;
      this.state.elapsed = 51.6;
      this.state.score = 11640;
      this.state.displayScore = 11640;
      this.state.combo = 18;
      this.state.feverTimer = 4.6;
      this.state.feverFlash = 0.2;
      this.state.stats.totalActions = 35;
      this.state.santaSpeech = "爆弾すらOK!!";
      this.state.santaSpeechTimer = 2;
      this.state.queue = [
        { ...ITEMS[13], uid: 21, x: L.activeX, isGold: true },
        { ...BOMBS[3], uid: 22, x: L.activeX + L.cardSpacing, isGold: false },
        { ...ITEMS[2], uid: 23, x: L.activeX + L.cardSpacing * 2, isGold: true },
      ];
      this.state.kidReact.left = { mood: "happy", timer: 0.9, text: "無理やり嬉しい!" };
      this.state.kidReact.center = { mood: "happy", timer: 0.9, text: "優勝!!" };
      this.state.kidReact.right = { mood: "happy", timer: 0.9, text: "万バズ確定!!" };
      this._spawnPopup(L.w / 2, L.belt.y - 22, "🪩 無理やり全肯定 FEVER x2!", "#fde047", L.isMobile ? 21 : 28);
      this._spawnParticles(L.sacks.center.cx, L.sacks.center.y, "#facc15", 20);
      this.renderer.render(this.state);
      return null;
    }

    if (shotName === "result") {
      this.state.showHudInShot = false;
      this.state.score = 10420;
      this.state.displayScore = 10420;
      this.state.queue = [];
      this.renderer.render(this.state);
      return {
        score: 10420,
        bestScore: 10420,
        isNewRecord: true,
        rank: getRankInfo(10420),
        badges: ["🔥 隠蔽の達人", "🪩 フィーバー中毒"],
        stats: {
          correct: 36,
          mistakes: 2,
          maxCombo: 21,
          bombYeet: 6,
          bombHits: 1,
          feverCount: 2,
          goldCaught: 3,
        },
        highlight: "カオスキッズに「年末調整の不備」を笑顔で誤配した",
        highlightItem: BOMBS[0],
        highlightMood: "bad",
      };
    }

    return null;
  }

  // Generate downloadable/shareable 1200x630 result scorecard PNG (Safari < 16 safe!)
  generateResultCardDataURL(summary) {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 630;
    const ctx = c.getContext("2d");
    const flavor = getShiftDateFlavor();

    const grad = ctx.createLinearGradient(0, 0, 1200, 630);
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(0.55, "#0f172a");
    grad.addColorStop(1, "#090d1e");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 630);

    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = i % 3 === 0 ? "rgba(250,204,21,0.5)" : "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc((i * 197) % 1200, (i * 113) % 630, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }

    // Card frame
    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = summary.rank.color || "#facc15";
    ctx.lineWidth = 7;
    roundRectPath(ctx, 44, 38, 1112, 554, 36);
    ctx.fill();
    ctx.stroke();

    // Header
    ctx.fillStyle = "#fde047";
    ctx.font = "900 26px 'M PLUS Rounded 1c', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(`${flavor.badge}｜クセ強サンタの無理やりプレゼント仕分け`, 86, 102);

    // Rank badge (uses real rank color or holographic gradient for SSS!)
    if (summary.rank.grade === "SSS") {
      const rg = ctx.createLinearGradient(86, 138, 276, 328);
      rg.addColorStop(0, "#fef08a");
      rg.addColorStop(0.5, "#f472b6");
      rg.addColorStop(1, "#38bdf8");
      ctx.fillStyle = rg;
    } else if (summary.rank.grade === "SS") {
      const rg = ctx.createLinearGradient(86, 138, 276, 328);
      rg.addColorStop(0, "#fef08a");
      rg.addColorStop(0.5, "#f97316");
      rg.addColorStop(1, "#dc2626");
      ctx.fillStyle = rg;
    } else {
      ctx.fillStyle = summary.rank.color || "#f59e0b";
    }
    roundRectPath(ctx, 86, 138, 190, 190, 32);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    const gradeFont = summary.rank.grade.length >= 3 ? 72 : summary.rank.grade.length === 2 ? 90 : 108;
    ctx.font = `900 ${gradeFont}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(summary.rank.grade, 181, 236);

    // Title & Score
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fef08a";
    ctx.font = "900 50px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText(summary.rank.title, 308, 206, 630);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 88px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText(`${summary.score.toLocaleString()} pt`, 308, 308);

    // Mini Santa illustration on top-right!
    this.renderer._drawSanta(ctx, { x: 1030, y: 222, scale: 1.38 }, {
      mode: "playing",
      time: 0,
      feverTimer: ["SSS", "SS", "S+", "S"].includes(summary.rank.grade) ? 1 : 0,
      santaThrowTimer: 0.1,
      santaThrowDir: "right",
      santaSpeech: "",
      reducedMotion: true,
    });

    // Badges
    if (summary.badges.length > 0) {
      ctx.font = "900 24px 'M PLUS Rounded 1c', sans-serif";
      ctx.fillStyle = "#e9d5ff";
      ctx.fillText(summary.badges.join("   "), 86, 386);
    }

    // Highlight box WITH huge item emoji!
    ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
    ctx.strokeStyle = "rgba(250, 204, 21, 0.72)";
    ctx.lineWidth = 3;
    roundRectPath(ctx, 86, 412, 1028, 98, 22);
    ctx.fill();
    ctx.stroke();

    if (summary.highlightItem && summary.highlightItem.icon) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff";
      ctx.font = "58px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(summary.highlightItem.icon, 146, 461);
    }

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fde047";
    ctx.font = "900 20px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText("🎁 今回のハイライト配送", 198, 446);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 28px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText(summary.highlight, 198, 488, 890);

    // Footer stats + URL
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 22px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText(
      `成功 ${summary.stats.correct}  /  最大コンボ ${summary.stats.maxCombo}  /  爆弾焼却 ${summary.stats.bombYeet}  /  ミス ${summary.stats.mistakes}`,
      86,
      556
    );
    ctx.textAlign = "right";
    ctx.fillStyle = "#7dd3fc";
    ctx.fillText(GAME_URL.replace("https://", ""), 1114, 556);

    return c.toDataURL("image/png");
  }

  buildShareURL(summary, extraRankLine = "") {
    const rankSuffix = extraRankLine ? `（${extraRankLine}）` : "";
    const text = [
      `【${summary.rank.grade}】${summary.rank.title}${rankSuffix}`,
      `スコア: ${summary.score.toLocaleString()}pt（最大${summary.stats.maxCombo}コンボ / 爆弾焼却${summary.stats.bombYeet}個）`,
      `ハイライト: ${summary.highlight}`,
      `#クセ強サンタ仕分け`,
      GAME_URL,
    ].join("\n");
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  }
}
