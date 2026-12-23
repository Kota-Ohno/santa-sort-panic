import { KIDS, KID_ORDER, FEVER_THRESHOLD, getShiftDateFlavor } from "./data.js";

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function getLayout(w, h) {
  const isMobile = w < 640;
  const isLandscapeShort = h < 500 && w > h;
  const isShort = h < 620;
  const padX = isMobile ? 10 : Math.max(24, w * 0.04);

  // Top HUD strip (leaves room at top-right for floating 44px mute btn)
  const hudH = isLandscapeShort ? 52 : isShort ? 62 : isMobile ? 76 : 74;

  // Bottom 3 kid sacks
  const sackGap = isMobile ? 8 : isLandscapeShort ? 12 : 20;
  const sackBottomPad = isLandscapeShort ? 8 : isMobile ? 14 : 18;
  const totalSackW = Math.min(isMobile ? w - padX * 2 : Math.min(1040, w - padX * 2), w - 16);
  const sackStartX = (w - totalSackW) / 2;
  const sackW = (totalSackW - sackGap * 2) / 3;
  const kidHeadAllowance = isLandscapeShort ? 32 : isMobile ? 54 : isShort ? 44 : 60;
  const sackH = isLandscapeShort
    ? Math.max(82, h * 0.22)
    : isShort
    ? Math.max(120, h * 0.24)
    : isMobile
    ? Math.min(196, Math.max(154, h * 0.23))
    : Math.min(190, Math.max(150, h * 0.255));
  const sackY = h - sackBottomPad - sackH;

  const sacks = {};
  KID_ORDER.forEach((id, i) => {
    sacks[id] = {
      id,
      x: sackStartX + i * (sackW + sackGap),
      y: sackY,
      w: sackW,
      h: sackH,
      cx: sackStartX + i * (sackW + sackGap) + sackW / 2,
      cy: sackY + sackH / 2,
      hitX: sackStartX + i * (sackW + sackGap) - 3,
      hitY: sackY - kidHeadAllowance,
      hitW: sackW + 6,
      hitH: sackH + kidHeadAllowance + 8,
    };
  });

  // Middle workspace between HUD and Kid Heads
  const midTop = hudH + (isLandscapeShort ? 4 : isMobile ? 10 : 8);
  const midBottom = sackY - kidHeadAllowance - (isLandscapeShort ? 6 : isMobile ? 12 : 10);
  const midH = Math.max(130, midBottom - midTop);

  // Conveyor belt sits in lower part of middle zone
  const beltH = isLandscapeShort ? 88 : isShort ? 108 : isMobile ? 132 : 142;
  const beltW = Math.min(isMobile ? w - 14 : Math.min(1060, w - 40), w - 12);
  const beltX = (w - beltW) / 2;
  const beltY = midBottom - beltH - (isLandscapeShort ? 4 : isMobile ? 8 : 10);
  const beltCY = beltY + beltH / 2;

  const cardW = isLandscapeShort ? 82 : isShort ? 96 : isMobile ? 112 : 132;
  const cardH = isLandscapeShort ? 82 : isShort ? 100 : isMobile ? 118 : 134;
  const cardSpacing = isLandscapeShort ? 96 : isMobile ? 116 : 150;
  const activeX = isMobile ? beltX + Math.max(66, cardW * 0.62) : beltX + beltW * 0.28;

  // Upper character area (Santa + Red Incinerator Chute)
  const upperTop = midTop;
  const upperBottom = beltY - (isLandscapeShort ? 6 : 14);
  const upperH = Math.max(68, upperBottom - upperTop);

  const santaX = isMobile ? w * 0.28 : w * 0.36;
  const santaY = upperTop + upperH * (isMobile ? 0.64 : 0.58);
  const santaScale = isLandscapeShort
    ? 0.56
    : isShort
    ? 0.72
    : isMobile
    ? Math.min(1.18, Math.max(0.95, upperH / 165))
    : Math.min(1.12, upperH / 122);

  // Incinerator Chute (tap target for bombs)
  const chuteW = isLandscapeShort ? 150 : isMobile ? Math.min(160, w * 0.43) : Math.min(206, w * 0.22);
  const chuteH = isLandscapeShort ? 62 : isShort ? 74 : isMobile ? 96 : 112;
  const chuteX = isMobile ? w - chuteW - 14 : Math.min(w - chuteW - 36, beltX + beltW - chuteW - 12);
  const chuteY = Math.max(upperTop + 4, beltY - chuteH - (isLandscapeShort ? 6 : isMobile ? 16 : 18));

  const chute = {
    x: chuteX,
    y: chuteY,
    w: chuteW,
    h: chuteH,
    cx: chuteX + chuteW / 2,
    cy: chuteY + chuteH / 2,
    hitX: chuteX - 10,
    hitY: chuteY - 10,
    hitW: chuteW + 20,
    hitH: chuteH + 20,
  };

  return {
    w,
    h,
    isMobile,
    isShort,
    isLandscapeShort,
    hudH,
    sacks,
    belt: { x: beltX, y: beltY, w: beltW, h: beltH, cy: beltCY },
    cardW,
    cardH,
    cardSpacing,
    activeX,
    santa: { x: santaX, y: santaY, scale: santaScale },
    chute,
    sackY,
    midTop,
    midBottom,
  };
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = 1;
    this.w = 1280;
    this.h = 720;
    this.layout = getLayout(this.w, this.h);
    this.dateFlavor = getShiftDateFlavor();
    this.snow = [];
    this._initSnow(64);
  }

  _initSnow(count) {
    this.snow = [];
    for (let i = 0; i < count; i++) {
      this.snow.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.5 + Math.random() * 2.8,
        speed: 0.025 + Math.random() * 0.055,
        drift: (Math.random() - 0.5) * 0.015,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.55,
      });
    }
  }

  resize(width, height) {
    this.w = Math.max(300, width);
    this.h = Math.max(360, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
    this.layout = getLayout(this.w, this.h);
    return this.layout;
  }

  updateSnow(dt, feverActive) {
    const mult = feverActive ? 2.4 : 1;
    for (const s of this.snow) {
      s.y += s.speed * mult * dt;
      s.x += (s.drift + Math.sin(s.phase + s.y * 8) * 0.008) * dt;
      if (s.y > 1.02) {
        s.y = -0.02;
        s.x = Math.random();
      }
      if (s.x < -0.02) s.x = 1.02;
      if (s.x > 1.02) s.x = -0.02;
    }
  }

  render(state) {
    const ctx = this.ctx;
    const { w, h } = this;
    const L = this.layout;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (state.isOgpShot) {
      this._renderOGP(ctx, w, h, state);
      ctx.restore();
      return;
    }

    const reducedMotion = Boolean(state.reducedMotion);
    const sx = reducedMotion ? 0 : state.shakeX || 0;
    const sy = reducedMotion ? 0 : state.shakeY || 0;
    ctx.translate(sx, sy);

    // 1. Background & atmosphere
    this._drawBackground(ctx, w, h, state);

    // 2. Workshop roof lights
    this._drawRoofLights(ctx, w, L.hudH, state);

    // 3. Snowy particles
    this._drawSnow(ctx, w, h, state.feverTimer > 0 && state.mode === "playing");

    // 4. Santa behind conveyor desk (positioned higher on title so he peeks heroically!)
    const santaPos =
      state.mode === "title"
        ? {
            x: w * 0.5,
            y: L.isMobile ? Math.max(92, h * 0.14) : Math.max(82, h * 0.13),
            scale: L.isMobile ? 1.15 : 1.12,
          }
        : L.santa;
    this._drawSanta(ctx, santaPos, state);

    // 5. Incinerator chute (bomb yeet target)
    const frontItem = state.queue && state.queue.length > 0 ? state.queue[0] : null;
    this._drawChute(ctx, L.chute, state, frontItem && frontItem.category === "bomb");

    // 6. Conveyor belt & gift cards
    this._drawConveyor(ctx, L, state);
    this._drawQueue(ctx, L, state);

    // 7. Kid sacks & expressive faces (plus world-space speech bubbles!)
    this._drawSacks(ctx, L, state);

    // 8. First-move visual tap guide (zero text wall!)
    if (state.mode === "playing" && state.stats.totalActions === 0 && frontItem) {
      this._drawFirstMoveGuide(ctx, L, frontItem, state.time);
    }

    // 9. Flying items
    this._drawFlyingItems(ctx, state);

    // 10. Particles
    this._drawParticles(ctx, state);

    // 11. Floating popups (width-clamped so never clipped)
    this._drawPopups(ctx, state);

    // 12. Top HUD
    if (state.mode === "playing" || state.mode === "result" || state.showHudInShot) {
      this._drawHUD(ctx, L, state);
    }

    // 13. Fever flash / Last 10s urgent frame
    if (state.mode === "playing") {
      this._drawScreenEffects(ctx, w, h, state);
    }

    ctx.restore();
  }

  _drawBackground(ctx, w, h, state) {
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const rush = state.mode === "playing" && state.timeLeft <= 10 && state.timeLeft > 0;
    const reduced = Boolean(state.reducedMotion);

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (fever) {
      const hue = reduced ? 320 : (state.time * 120) % 360;
      grad.addColorStop(0, `hsl(${hue}, 62%, 22%)`);
      grad.addColorStop(0.5, `hsl(${(hue + 55) % 360}, 58%, 16%)`);
      grad.addColorStop(1, "#0b1024");
    } else if (rush) {
      const pulse = reduced ? 0.5 : 0.5 + 0.5 * Math.sin(state.time * 10);
      grad.addColorStop(0, `rgb(${45 + pulse * 36}, 18, 42)`);
      grad.addColorStop(0.55, "#1a173e");
      grad.addColorStop(1, "#0b1022");
    } else {
      grad.addColorStop(0, "#1d2458");
      grad.addColorStop(0.5, "#111a3a");
      grad.addColorStop(1, "#090f22");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(-30, -30, w + 60, h + 60);

    // Radial glow
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.58);
    if (fever) {
      glow.addColorStop(0, "rgba(250, 204, 21, 0.28)");
      glow.addColorStop(0.5, "rgba(236, 72, 153, 0.14)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    } else {
      glow.addColorStop(0, "rgba(56, 189, 248, 0.12)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Subtle disco beams during FEVER
    if (fever && !reduced) {
      ctx.save();
      ctx.globalAlpha = 0.13;
      for (let i = 0; i < 6; i++) {
        const angle = state.time * 1.4 + (i * Math.PI) / 3;
        ctx.fillStyle = i % 2 === 0 ? "#fde047" : "#f472b6";
        ctx.beginPath();
        ctx.moveTo(w * 0.5, -20);
        ctx.lineTo(w * 0.5 + Math.cos(angle) * w, h);
        ctx.lineTo(w * 0.5 + Math.cos(angle + 0.2) * w, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Moon silhouette
    const moonX = w * 0.12;
    const moonY = h * 0.22;
    ctx.save();
    ctx.fillStyle = "rgba(254, 249, 195, 0.11)";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(254, 249, 195, 0.2)";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Factory floor
    ctx.fillStyle = "rgba(7, 12, 26, 0.55)";
    ctx.fillRect(0, h * 0.62, w, h * 0.42);
  }

  _drawRoofLights(ctx, w, hudH, state) {
    const yBase = state.mode === "title" ? 18 : hudH + 3;
    const count = Math.max(10, Math.floor(w / 46));
    const colors = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f472b6"];
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const speed = state.reducedMotion ? 0 : fever ? 12 : state.timeLeft <= 10 ? 9 : 3.2;

    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const x = (i / count) * w;
      const y = yBase + Math.sin((i / count) * Math.PI * 4) * 5;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let i = 0; i <= count; i++) {
      const x = (i / count) * w;
      const y = yBase + Math.sin((i / count) * Math.PI * 4) * 5 + 3;
      const c = colors[i % colors.length];
      const on = speed === 0 ? true : Math.sin(state.time * speed + i * 0.9) > -0.25;
      ctx.fillStyle = on ? c : "rgba(255,255,255,0.2)";
      if (on) {
        ctx.shadowColor = c;
        ctx.shadowBlur = 10;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSnow(ctx, w, h, fever) {
    ctx.save();
    for (const s of this.snow) {
      ctx.fillStyle = fever ? `rgba(254, 240, 138, ${s.alpha})` : `rgba(255, 255, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSanta(ctx, santa, state) {
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const bob = state.reducedMotion ? 0 : Math.sin(state.time * (fever ? 14 : 4.5)) * (fever ? 5 : 2.5);
    const throwAnim = state.santaThrowTimer > 0 ? Math.sin((state.santaThrowTimer / 0.2) * Math.PI) : 0;
    const lean =
      state.santaThrowDir === "left"
        ? -0.22 * throwAnim
        : state.santaThrowDir === "right"
        ? 0.22 * throwAnim
        : 0;
    const stretchY = 1 + 0.1 * throwAnim;
    const stretchX = 1 - 0.08 * throwAnim;

    ctx.save();
    ctx.translate(santa.x, santa.y + bob);
    ctx.rotate(lean);
    ctx.scale(santa.scale * stretchX, santa.scale * stretchY);

    // Coat / shoulders
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 3;
    roundRectPath(ctx, -46, 12, 92, 58, 26);
    ctx.fill();
    ctx.stroke();

    // Fur trim center
    ctx.fillStyle = "#f8fafc";
    roundRectPath(ctx, -11, 14, 22, 56, 8);
    ctx.fill();

    // Belt buckle
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-45, 42, 90, 11);
    ctx.fillStyle = "#facc15";
    roundRectPath(ctx, -10, 40, 20, 15, 3);
    ctx.fill();

    // Arms throwing
    const leftArmAngle =
      state.santaThrowDir === "left" ? -1.1 * throwAnim - 0.2 : -0.35 + Math.sin(state.time * 4) * 0.08;
    const rightArmAngle =
      state.santaThrowDir === "right" ? 1.1 * throwAnim + 0.2 : 0.35 - Math.sin(state.time * 4) * 0.08;
    this._drawSantaArm(ctx, -42, 24, leftArmAngle, state.santaThrowDir === "up" ? -throwAnim * 20 : 0);
    this._drawSantaArm(ctx, 42, 24, rightArmAngle, state.santaThrowDir === "up" ? -throwAnim * 20 : 0);

    // Head
    ctx.fillStyle = "#fed7aa";
    ctx.strokeStyle = "#7c2d12";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -10, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy Beard
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-28, -4);
    ctx.quadraticCurveTo(-34, 26, -12, 32);
    ctx.quadraticCurveTo(0, 42, 12, 32);
    ctx.quadraticCurveTo(34, 26, 28, -4);
    ctx.quadraticCurveTo(0, 12, -28, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Mustache
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(-9, 3, 12, 6, -0.2, 0, Math.PI * 2);
    ctx.ellipse(9, 3, 12, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Mouth
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.ellipse(0, 12, throwAnim > 0.2 || fever ? 9 : 6, throwAnim > 0.2 || fever ? 8 : 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Nose
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, -3, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // Shades (cool black, rainbow in fever!)
    const shadeGrad = ctx.createLinearGradient(-22, -18, 22, -8);
    if (fever) {
      shadeGrad.addColorStop(0, "#facc15");
      shadeGrad.addColorStop(0.5, "#f472b6");
      shadeGrad.addColorStop(1, "#38bdf8");
    } else {
      shadeGrad.addColorStop(0, "#020617");
      shadeGrad.addColorStop(1, "#334155");
    }
    ctx.fillStyle = shadeGrad;
    ctx.strokeStyle = fever ? "#fff" : "#94a3b8";
    ctx.lineWidth = 2;
    roundRectPath(ctx, -23, -20, 20, 12, 4);
    ctx.fill();
    ctx.stroke();
    roundRectPath(ctx, 3, -20, 20, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-3, -16, 6, 3);
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillRect(-19, -18, 5, 3);
    ctx.fillRect(7, -18, 5, 3);

    // Santa Hat
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#7f1d1d";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-30, -28);
    ctx.quadraticCurveTo(-10, -64, 34, -46);
    ctx.lineTo(28, -28);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(36, -44, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f8fafc";
    roundRectPath(ctx, -33, -34, 66, 13, 6);
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Deadline Headband (〆切)
    ctx.fillStyle = "#fef08a";
    ctx.strokeStyle = "#dc2626";
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -24, -33, 48, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#b91c1c";
    ctx.font = "900 9px 'M PLUS Rounded 1c', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("〆切", 0, -26.5);

    ctx.restore();

    // Santa Speech bubble (world-clamped, clear of top HUD!)
    if (state.santaSpeech && state.santaSpeechTimer > 0 && state.mode === "playing") {
      const bubbleX = santa.x + (this.layout.isMobile ? 48 * santa.scale : 84 * santa.scale);
      const bubbleY = Math.max(this.layout.hudH + 22, santa.y - 52 * santa.scale);
      this._drawSpeechBubble(
        ctx,
        bubbleX,
        bubbleY,
        state.santaSpeech,
        fever ? "#fde047" : "#ffffff",
        "#0f172a",
        this.layout.isMobile ? 12 : 14
      );
    }
  }

  _drawSantaArm(ctx, x, y, angle, offsetY) {
    ctx.save();
    ctx.translate(x, y + offsetY);
    ctx.rotate(angle);
    ctx.fillStyle = "#dc2626";
    roundRectPath(ctx, -9, -4, 18, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, 24, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawChute(ctx, chute, state, bombAlert) {
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const activeAlert = bombAlert && !fever;
    const pulse = activeAlert && !state.reducedMotion ? 0.5 + 0.5 * Math.sin(state.time * 16) : 0;
    const scale =
      state.chuteBounceTimer > 0
        ? 1 + 0.12 * Math.sin((state.chuteBounceTimer / 0.25) * Math.PI)
        : activeAlert
        ? 1 + pulse * 0.055
        : 1;

    ctx.save();
    ctx.translate(chute.cx, chute.cy);
    ctx.scale(scale, scale);

    const hw = chute.w / 2;
    const hh = chute.h / 2;

    if (activeAlert) {
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 22 + pulse * 18;
    }

    const grad = ctx.createLinearGradient(0, -hh, 0, hh);
    if (activeAlert) {
      grad.addColorStop(0, "#ef4444");
      grad.addColorStop(1, "#991b1b");
    } else {
      grad.addColorStop(0, "#7f1d1d");
      grad.addColorStop(1, "#3b0f14");
    }
    ctx.fillStyle = grad;
    ctx.strokeStyle = activeAlert ? "#fef08a" : "#f87171";
    ctx.lineWidth = activeAlert ? 4.5 : 2.5;
    roundRectPath(ctx, -hw, -hh, chute.w, chute.h, 18);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Dark furnace opening
    ctx.fillStyle = "#120608";
    roundRectPath(ctx, -hw + 12, -hh + 10, chute.w - 24, chute.h * 0.42, 10);
    ctx.fill();

    // Animated flames
    const flames = 5;
    for (let i = 0; i < flames; i++) {
      const fx = -hw + 24 + (i / (flames - 1)) * (chute.w - 48);
      const fh = (activeAlert ? 22 : 13) + Math.sin(state.time * 14 + i * 1.4) * 5;
      ctx.fillStyle = i % 2 === 0 ? "#f97316" : "#facc15";
      ctx.beginPath();
      ctx.moveTo(fx - 9, -hh + 10 + chute.h * 0.42);
      ctx.quadraticCurveTo(fx, -hh + 10 + chute.h * 0.42 - fh * 1.4, fx + 9, -hh + 10 + chute.h * 0.42);
      ctx.closePath();
      ctx.fill();
    }

    // Unified label: 🔥 燃やす
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = activeAlert ? "#fef08a" : "#fecaca";
    const fontSize = this.layout.isLandscapeShort ? 13 : this.layout.isMobile ? 15 : 17;
    ctx.font = `900 ${fontSize}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillText(activeAlert ? "🔥 今すぐ燃やす!" : "🔥 燃やす", 0, hh * 0.3);

    ctx.font = `700 ${this.layout.isMobile ? 10 : 12}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillStyle = activeAlert ? "#ffffff" : "rgba(255,255,255,0.78)";
    ctx.fillText(this.layout.isMobile ? "爆弾をタップ" : "爆弾 [↑ / W / Space]", 0, hh * 0.68);

    ctx.restore();
  }

  _drawConveyor(ctx, L, state) {
    const { belt } = L;
    const fever = state.mode === "playing" && state.feverTimer > 0;

    ctx.save();
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    roundRectPath(ctx, belt.x, belt.y + 8, belt.w, belt.h, 22);
    ctx.fill();

    // Frame
    ctx.fillStyle = fever ? "#facc15" : "#475569";
    ctx.strokeStyle = fever ? "#fff" : "#94a3b8";
    ctx.lineWidth = 3;
    roundRectPath(ctx, belt.x, belt.y, belt.w, belt.h, 20);
    ctx.fill();
    ctx.stroke();

    const innerPad = 9;
    const ix = belt.x + innerPad;
    const iy = belt.y + innerPad;
    const iw = belt.w - innerPad * 2;
    const ih = belt.h - innerPad * 2;

    ctx.save();
    roundRectPath(ctx, ix, iy, iw, ih, 13);
    ctx.clip();

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(ix, iy, iw, ih);

    // Moving chevrons
    const stripeGap = 36;
    const speedPx = state.mode === "playing" ? (fever ? 180 : 110 + state.elapsed * 1.1) : 45;
    const offset = state.reducedMotion ? 0 : (state.time * speedPx) % stripeGap;

    ctx.fillStyle = fever ? "rgba(250, 204, 21, 0.22)" : "rgba(148, 163, 184, 0.14)";
    for (let x = ix + iw + stripeGap - offset; x > ix - stripeGap; x -= stripeGap) {
      ctx.beginPath();
      ctx.moveTo(x, iy);
      ctx.lineTo(x + 14, iy);
      ctx.lineTo(x + 4, iy + ih / 2);
      ctx.lineTo(x + 14, iy + ih);
      ctx.lineTo(x, iy + ih);
      ctx.lineTo(x - 10, iy + ih / 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = "#334155";
    ctx.fillRect(ix, iy, iw, 6);
    ctx.fillRect(ix, iy + ih - 6, iw, 6);

    const targetGrad = ctx.createRadialGradient(L.activeX, belt.cy, 8, L.activeX, belt.cy, L.cardW * 0.72);
    targetGrad.addColorStop(0, "rgba(250, 204, 21, 0.34)");
    targetGrad.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = targetGrad;
    ctx.fillRect(L.activeX - L.cardW, iy, L.cardW * 2, ih);

    ctx.restore();

    // End caps
    ctx.fillStyle = "#dc2626";
    roundRectPath(ctx, belt.x - 4, belt.y + 6, 12, belt.h - 12, 6);
    ctx.fill();
    roundRectPath(ctx, belt.x + belt.w - 8, belt.y + 6, 12, belt.h - 12, 6);
    ctx.fill();

    // High-contrast overflow warning pill tucked safely LEFT of the chute
    if (state.mode === "playing" && state.queue.length >= 4) {
      const pillW = 86;
      const pillH = 22;
      const pillX = belt.x + 10;
      const pillY = belt.y - pillH - 6;
      const warnPulse = state.reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(state.time * 14);
      ctx.fillStyle = `rgba(220, 38, 38, ${warnPulse})`;
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 2;
      roundRectPath(ctx, pillX, pillY, pillW, pillH, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 12px 'M PLUS Rounded 1c', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⚠ 渋滞中!", pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    }

    ctx.restore();
  }

  _drawQueue(ctx, L, state) {
    if (!state.queue || state.queue.length === 0) return;

    // Clip non-front items slightly inside conveyor area? Keep front overflowing nicely!
    for (let i = state.queue.length - 1; i >= 0; i--) {
      const item = state.queue[i];
      const isFront = i === 0;
      const dragOffsetX = isFront && state.drag ? state.drag.dx : 0;
      const dragOffsetY = isFront && state.drag ? state.drag.dy : 0;
      const jiggle = isFront && state.frontJiggleTimer > 0 ? Math.sin(state.frontJiggleTimer * 70) * 6 : 0;
      const x = item.x + dragOffsetX + jiggle;
      const y =
        L.belt.cy +
        dragOffsetY +
        (state.reducedMotion ? 0 : Math.sin(state.time * 6 + item.uid) * (isFront ? 2.5 : 1));
      const scale = isFront ? 1.07 : 0.88;
      // Only show real category color for mystery items once they reach the front!
      const hideCategory = Boolean(item.isMystery) && !isFront && item.category !== "bomb";
      this._drawItemCard(ctx, item, x, y, L.cardW * scale, L.cardH * scale, isFront, state, hideCategory);
    }
  }

  _drawItemCard(ctx, item, cx, cy, w, h, isFront, state, hideCategory = false) {
    const isBomb = item.category === "bomb";
    const isGold = Boolean(item.isGold) && !isBomb;
    const catInfo = isBomb ? null : KIDS[item.category];
    const fever = state.mode === "playing" && state.feverTimer > 0;

    ctx.save();
    ctx.translate(cx, cy);

    if (isBomb && !state.reducedMotion) {
      const rot = Math.sin(state.time * 22 + item.uid) * 0.06;
      ctx.rotate(rot);
    } else if (isFront && state.drag && Math.abs(state.drag.dx) > 4) {
      ctx.rotate(Math.max(-0.28, Math.min(0.28, state.drag.dx * 0.003)));
    }

    const x = -w / 2;
    const y = -h / 2;

    // Front-most glowing reticle
    if (isFront) {
      const ringPulse = state.reducedMotion ? 0.8 : 0.5 + 0.5 * Math.sin(state.time * 10);
      ctx.strokeStyle = isBomb && !fever
        ? `rgba(239, 68, 68, ${0.65 + ringPulse * 0.35})`
        : isGold
        ? `rgba(250, 204, 21, ${0.75 + ringPulse * 0.25})`
        : `rgba(255, 255, 255, ${0.55 + ringPulse * 0.35})`;
      ctx.lineWidth = isBomb || isGold ? 5 : 4;
      roundRectPath(ctx, x - 7, y - 7, w + 14, h + 14, 22);
      ctx.stroke();
    }

    // Card drop shadow
    ctx.fillStyle = "rgba(0,0,0,0.42)";
    roundRectPath(ctx, x + 2, y + 6, w, h, 17);
    ctx.fill();

    // Card body (PRESERVE category color on Gold items via border/ribbon!)
    if (isBomb && !fever) {
      const bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, "#7f1d1d");
      bg.addColorStop(1, "#2a080c");
      ctx.fillStyle = bg;
      ctx.strokeStyle = Math.sin(state.time * 18) > 0 ? "#fef08a" : "#ef4444";
    } else if (isBomb && fever) {
      const bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, "#fef08a");
      bg.addColorStop(1, "#f472b6");
      ctx.fillStyle = bg;
      ctx.strokeStyle = "#ffffff";
    } else if (hideCategory) {
      const bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, "#e2e8f0");
      bg.addColorStop(1, "#cbd5e1");
      ctx.fillStyle = bg;
      ctx.strokeStyle = "#64748b";
    } else {
      const bg = ctx.createLinearGradient(0, y, 0, y + h);
      bg.addColorStop(0, isGold ? "#fffef0" : "#ffffff");
      bg.addColorStop(1, isGold ? "#fef08a" : "#e2e8f0");
      ctx.fillStyle = bg;
      ctx.strokeStyle = catInfo.color;
    }
    ctx.lineWidth = isFront ? 5.5 : 3.5;
    roundRectPath(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();

    // Outer thin gold sparkle rim for Gold items (keeps inner category color crystal clear!)
    if (isGold) {
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 3;
      roundRectPath(ctx, x + 2.5, y + 2.5, w - 5, h - 5, 13.5);
      ctx.stroke();
    }

    // Header ribbon
    if (isBomb) {
      ctx.fillStyle = fever ? "#ec4899" : "#ef4444";
      roundRectPath(ctx, x + 6, y + 6, w - 12, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.font = `900 ${this.layout.isMobile ? 10.5 : 12}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(fever ? "🪩 全部OK!" : "🔥 燃やす!", 0, y + 17);
    } else if (hideCategory) {
      ctx.fillStyle = "#475569";
      roundRectPath(ctx, x + 6, y + 6, w - 12, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.font = `900 ${this.layout.isMobile ? 10.5 : 12}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("？ シークレット", 0, y + 17);
    } else {
      ctx.fillStyle = catInfo.color;
      roundRectPath(ctx, x + 6, y + 6, w - 12, 22, 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${this.layout.isMobile ? 10.5 : 12}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(isGold ? `${catInfo.icon}★2倍 ${catInfo.shortName}` : `${catInfo.icon} ${catInfo.shortName}`, 0, y + 17);
    }

    // Large Emoji Icon (always reset fillStyle to opaque white!)
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.font = `${Math.round(h * 0.36)}px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(item.icon, 0, y + h * 0.54);

    // Item Name
    ctx.fillStyle = isBomb && !fever ? "#fef08a" : "#0f172a";
    const nameLen = item.name.length;
    const baseSize = this.layout.isMobile ? (nameLen >= 8 ? 10.5 : 12) : nameLen >= 8 ? 12 : 13.5;
    ctx.font = `900 ${baseSize}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillText(item.name, 0, y + h - 16, w - 10);

    ctx.restore();
  }

  _drawSacks(ctx, L, state) {
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const frontItem = state.queue && state.queue.length > 0 ? state.queue[0] : null;
    const frontMatchesFever = fever && frontItem;
    const pendingBubbles = [];

    KID_ORDER.forEach((id) => {
      const sack = L.sacks[id];
      const kid = KIDS[id];
      const react = state.kidReact[id] || { mood: "idle", timer: 0, text: "" };
      const isHighlighted = frontItem && (frontItem.category === id || frontMatchesFever);
      const reactBounce = react.timer > 0 ? Math.sin((react.timer / 0.35) * Math.PI) * 10 : 0;
      const hintBounce = state.hintSack === id && state.hintSackTimer > 0 ? Math.sin(state.hintSackTimer * 28) * 8 : 0;

      ctx.save();
      ctx.translate(sack.cx, sack.y - (reactBounce + hintBounce) * 0.5);

      // Peeking Kid Face
      this._drawKidFace(ctx, 0, L.isLandscapeShort ? -18 : -24, kid, react, state.time, fever, L.isMobile || L.isLandscapeShort);

      if (isHighlighted && state.mode === "playing") {
        ctx.shadowColor = fever ? "#facc15" : kid.colorLight;
        ctx.shadowBlur = fever ? 26 : 16;
      }

      // Sack Drop Shadow
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      roundRectPath(ctx, -sack.w / 2, 8, sack.w, sack.h, 22);
      ctx.fill();

      // Main Sack Button
      const grad = ctx.createLinearGradient(0, 0, 0, sack.h);
      grad.addColorStop(0, kid.color);
      grad.addColorStop(1, kid.colorDark);
      ctx.fillStyle = grad;
      ctx.strokeStyle = isHighlighted ? "#fef08a" : "#ffffff";
      ctx.lineWidth = isHighlighted ? 4.5 : 3;
      roundRectPath(ctx, -sack.w / 2, 0, sack.w, sack.h, 22);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner rim shine
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      roundRectPath(ctx, -sack.w / 2 + 8, 7, sack.w - 16, 16, 8);
      ctx.fill();

      // Center Icon (FIX: reset opaque fillStyle so emoji is NEVER translucent!)
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const iconSize = L.isLandscapeShort ? 26 : L.isMobile ? 42 : 48;
      ctx.font = `${iconSize}px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif`;
      ctx.fillText(kid.icon, 0, sack.h * (L.isLandscapeShort ? 0.3 : 0.33));

      // Kid Name
      ctx.fillStyle = "#ffffff";
      ctx.font = `900 ${L.isLandscapeShort ? 14 : L.isMobile ? 16 : 22}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.fillText(L.isMobile ? kid.shortName : kid.name, 0, sack.h * 0.62);

      // Short demand pill
      if (!L.isLandscapeShort) {
        const pillW = Math.min(sack.w - 14, L.isMobile ? 96 : 150);
        const pillH = L.isMobile ? 22 : 26;
        ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
        roundRectPath(ctx, -pillW / 2, sack.h * 0.78 - pillH / 2, pillW, pillH, 999);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.font = `900 ${L.isMobile ? 10.5 : 13}px 'M PLUS Rounded 1c', sans-serif`;
        ctx.fillText(kid.demand, 0, sack.h * 0.78);
      }

      // Desktop-only key hint badge
      if (!L.isMobile && L.w >= 720 && !L.isLandscapeShort) {
        ctx.fillStyle = "rgba(255,255,255,0.92)";
        roundRectPath(ctx, -34, sack.h - 14, 68, 22, 8);
        ctx.fill();
        ctx.fillStyle = "#0f172a";
        ctx.font = "900 11px 'M PLUS Rounded 1c', sans-serif";
        ctx.fillText(kid.keyHint, 0, sack.h - 3);
      }

      ctx.restore();

      // Queue speech bubble to be rendered in WORLD coordinates so clamping works accurately!
      if (react.text && react.timer > 0) {
        const bubbleColor =
          react.mood === "happy" ? "#dcfce7" : react.mood === "bad" ? "#fee2e2" : "#ffffff";
        pendingBubbles.push({
          cx: sack.cx,
          cy: sack.y - (L.isLandscapeShort ? 48 : 66) - (reactBounce + hintBounce) * 0.4,
          text: react.text,
          bg: bubbleColor,
          fg: "#0f172a",
          size: L.isMobile ? 11 : 13,
        });
      }
    });

    for (const b of pendingBubbles) {
      this._drawSpeechBubble(ctx, b.cx, b.cy, b.text, b.bg, b.fg, b.size);
    }
  }

  _drawKidFace(ctx, x, y, kid, react, time, fever, compact) {
    const r = compact ? 20 : 26;
    const isHappy = react.mood === "happy" || fever;
    const isBad = react.mood === "bad";
    const bob = Math.sin(time * (isHappy ? 12 : 3.5) + (kid.id === "center" ? 1.5 : 0)) * (isHappy ? 3 : 1.5);

    ctx.save();
    ctx.translate(x, y + bob);

    ctx.fillStyle = kid.shirtColor;
    ctx.beginPath();
    ctx.arc(0, r * 0.9, r * 1.15, Math.PI, 0);
    ctx.fill();

    ctx.fillStyle = "#fde68a";
    ctx.strokeStyle = kid.colorDark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = kid.hairColor;
    ctx.beginPath();
    ctx.arc(0, -r * 0.25, r * 0.96, Math.PI, 0);
    ctx.fill();
    if (kid.id === "right") {
      ctx.beginPath();
      ctx.moveTo(-10, -r * 0.8);
      ctx.lineTo(0, -r * 1.4);
      ctx.lineTo(10, -r * 0.8);
      ctx.fill();
    } else if (kid.id === "center") {
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-r * 0.92, -r * 0.45, r * 1.84, 6);
    }

    ctx.strokeStyle = "#0f172a";
    ctx.fillStyle = "#0f172a";
    ctx.lineWidth = 2.4;
    if (isHappy) {
      ctx.beginPath();
      ctx.arc(-8, 1, 5, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(8, 1, 5, Math.PI, 0);
      ctx.stroke();
    } else if (isBad) {
      ctx.beginPath();
      ctx.moveTo(-12, -2); ctx.lineTo(-5, 2); ctx.lineTo(-12, 6);
      ctx.moveTo(12, -2); ctx.lineTo(5, 2); ctx.lineTo(12, 6);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-8, 0, 3.2, 0, Math.PI * 2);
      ctx.arc(8, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = isBad ? "#ef4444" : "#991b1b";
    ctx.beginPath();
    if (isHappy) {
      ctx.arc(0, 7, 7, 0, Math.PI);
      ctx.fill();
    } else if (isBad) {
      ctx.arc(0, 14, 6, Math.PI, 0);
      ctx.stroke();
    } else {
      ctx.arc(0, 8, 4.5, 0, Math.PI);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawFirstMoveGuide(ctx, L, frontItem, time) {
    const isBomb = frontItem.category === "bomb";
    const target = isBomb
      ? { x: L.chute.cx, y: L.chute.cy }
      : { x: L.sacks[frontItem.category].cx, y: L.sacks[frontItem.category].cy - 18 };
    const bob = Math.sin(time * 9) * 10;

    ctx.save();
    // Pulsing target ring directly on the sack/chute to TAP!
    const ringAlpha = 0.55 + 0.4 * Math.sin(time * 8);
    ctx.strokeStyle = `rgba(254, 240, 138, ${ringAlpha})`;
    ctx.lineWidth = 5;
    const r = 34 + Math.sin(time * 8) * 6;
    ctx.beginPath();
    ctx.arc(target.x, target.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Tapping finger icon right over the target (opaque white fill!)
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.font = "44px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("👆", target.x, target.y + 38 + bob);

    // Compact badge
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, target.x - 42, target.y - r - 28, 84, 24, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fde047";
    ctx.font = "900 12px 'M PLUS Rounded 1c', sans-serif";
    ctx.fillText("ここを押す!", target.x, target.y - r - 15.5);
    ctx.restore();
  }

  _drawFlyingItems(ctx, state) {
    for (const f of state.flying) {
      const t = Math.min(1, f.t);
      const ease = 1 - Math.pow(1 - t, 2);
      const x = f.sx + (f.tx - f.sx) * ease;
      const y = f.sy + (f.ty - f.sy) * ease - Math.sin(t * Math.PI) * f.arcH;
      const scale = 1 - t * 0.42;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(f.spin * t);
      ctx.scale(scale, scale);

      ctx.globalAlpha = Math.max(0.45, 1 - t * 0.35);
      ctx.fillStyle = "#ffffff"; // FIX: prevent floor alpha leak on emoji!
      ctx.font = "54px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(f.item.icon, 0, 0);
      ctx.restore();
    }
  }

  _drawParticles(ctx, state) {
    ctx.save();
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.shape === "star") {
        ctx.rect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPopups(ctx, state) {
    ctx.save();
    for (const p of state.popups) {
      const alpha = Math.min(1, (p.life / p.maxLife) * 2);
      const baseSize = p.size || 24;
      ctx.font = `900 ${baseSize}px 'M PLUS Rounded 1c', sans-serif`;
      const maxAllowedW = this.w - 24;
      const measuredW = ctx.measureText(p.text).width;
      const fitScale = measuredW > maxAllowedW ? maxAllowedW / measuredW : 1;
      const scale = (p.scale || 1) * fitScale;
      const drawW = measuredW * scale;
      const clampedX = Math.max(drawW / 2 + 12, Math.min(this.w - drawW / 2 - 12, p.x));
      const clampedY = Math.max(this.layout.hudH + 20, Math.min(this.h - 24, p.y));

      ctx.save();
      ctx.translate(clampedX, clampedY);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#0f172a";
      ctx.strokeText(p.text, 0, 0);
      ctx.fillStyle = p.color || "#fde047";
      ctx.fillText(p.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawSpeechBubble(ctx, cx, cy, text, bg, fg, fontSize = 13) {
    ctx.save();
    ctx.font = `900 ${fontSize}px 'M PLUS Rounded 1c', sans-serif`;
    const metrics = ctx.measureText(text);
    const padX = 10;
    const bw = Math.min(this.w * 0.44, metrics.width + padX * 2);
    const bh = fontSize + 13;

    const clampedX = Math.max(bw / 2 + 8, Math.min(this.w - bw / 2 - 8, cx));
    const clampedY = Math.max(this.layout.hudH + bh / 2 + 6, cy);

    ctx.fillStyle = bg;
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, clampedX - bw / 2, clampedY - bh / 2, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    // Tail triangle pointing toward true speaker cx
    const tailX = Math.max(clampedX - bw / 2 + 12, Math.min(clampedX + bw / 2 - 12, cx));
    ctx.beginPath();
    ctx.moveTo(tailX - 5, clampedY + bh / 2 - 1);
    ctx.lineTo(tailX, clampedY + bh / 2 + 7);
    ctx.lineTo(tailX + 5, clampedY + bh / 2 - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, clampedX, clampedY + 0.5, bw - 10);
    ctx.restore();
  }

  _drawHUD(ctx, L, state) {
    const { w, hudH, isMobile } = L;
    const fever = state.mode === "playing" && state.feverTimer > 0;
    const rush = state.mode === "playing" && state.timeLeft <= 10 && state.timeLeft > 0;

    ctx.save();
    ctx.fillStyle = "rgba(7, 11, 24, 0.78)";
    ctx.fillRect(0, 0, w, hudH);
    ctx.fillStyle = fever ? "#facc15" : rush ? "#ef4444" : "rgba(255,255,255,0.16)";
    ctx.fillRect(0, hudH - 2.5, w, 2.5);

    const rightEdge = w - 64; // comfortable space before floating mute button

    // 1. Timer + 23:59:XX live clock flavor (left)
    const secLeft = Math.ceil(Math.max(0, state.timeLeft));
    const clockSec = String(Math.min(59, Math.max(0, 60 - secLeft))).padStart(2, "0");
    const clockText = secLeft <= 0 ? "12/24 00:00" : `23:59:${clockSec}`;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = rush ? "#fecaca" : "#94a3b8";
    ctx.font = `900 ${isMobile ? 9.5 : 11}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillText(clockText, 12, isMobile ? 18 : 19);

    ctx.fillStyle = rush
      ? state.reducedMotion || Math.sin(state.time * 16) > 0 ? "#ef4444" : "#fde047"
      : "#ffffff";
    ctx.font = `900 ${isMobile ? 28 : 34}px 'M PLUS Rounded 1c', sans-serif`;
    const timerStr = `${secLeft}s`;
    ctx.fillText(timerStr, 12, isMobile ? 47 : 48);
    const timerRightX = 12 + ctx.measureText(timerStr).width + 14;

    // 2. Score (measure width FIRST so gauge NEVER overlaps it!)
    const dispScore = Math.round(state.displayScore ?? state.score).toLocaleString();
    ctx.textAlign = "right";
    ctx.fillStyle = "#fde047";
    ctx.font = `900 ${isMobile ? 9.5 : 11}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillText("SCORE", rightEdge, isMobile ? 18 : 19);

    ctx.fillStyle = "#ffffff";
    const scoreFontSize = isMobile ? (dispScore.length >= 6 ? 20 : 23) : 32;
    ctx.font = `900 ${scoreFontSize}px 'M PLUS Rounded 1c', sans-serif`;
    ctx.fillText(dispScore, rightEdge, isMobile ? 47 : 48);
    const scoreLeftX = rightEdge - ctx.measureText(dispScore).width - 14;

    // 3. Combo & FEVER Gauge safely bounded between timerRightX and scoreLeftX
    const availW = Math.max(84, scoreLeftX - timerRightX);
    const centerW = isMobile ? availW : Math.min(340, availW);
    const centerX = timerRightX + (availW - centerW) / 2;
    const barCenterX = centerX + centerW / 2;
    const barY = isMobile ? 44 : 44;
    const barH = 14;

    ctx.textAlign = "center";
    if (fever) {
      ctx.fillStyle = "#fde047";
      ctx.font = `900 ${isMobile ? 12 : 16}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.fillText(
        isMobile ? `🪩 FEVER ${state.feverTimer.toFixed(1)}s` : `🪩 FEVER x2! (${state.feverTimer.toFixed(1)}s)`,
        barCenterX,
        22,
        centerW + 16
      );
    } else {
      ctx.fillStyle = state.combo >= 5 ? "#fde047" : "#e2e8f0";
      ctx.font = `900 ${isMobile ? 12.5 : 16}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.fillText(
        state.combo > 0 ? `${state.combo} COMBO!` : `FEVERまで ${FEVER_THRESHOLD}`,
        barCenterX,
        22,
        centerW + 12
      );
    }

    ctx.fillStyle = "rgba(255,255,255,0.16)";
    roundRectPath(ctx, centerX, barY, centerW, barH, 999);
    ctx.fill();

    const ratio = fever
      ? Math.max(0, state.feverTimer / 7.0)
      : Math.min(1, (state.combo % FEVER_THRESHOLD) / FEVER_THRESHOLD);
    if (ratio > 0) {
      const g = ctx.createLinearGradient(centerX, 0, centerX + centerW, 0);
      if (fever) {
        g.addColorStop(0, "#facc15");
        g.addColorStop(0.5, "#f472b6");
        g.addColorStop(1, "#38bdf8");
      } else {
        g.addColorStop(0, "#38bdf8");
        g.addColorStop(1, "#facc15");
      }
      ctx.fillStyle = g;
      roundRectPath(ctx, centerX, barY, Math.max(barH, centerW * ratio), barH, 999);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawScreenEffects(ctx, w, h, state) {
    if (state.feverFlash > 0 && !state.reducedMotion) {
      ctx.save();
      ctx.fillStyle = `rgba(254, 240, 138, ${state.feverFlash * 0.42})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (state.timeLeft <= 10 && state.timeLeft > 0) {
      const pulse = state.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(state.time * 12);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 10 + pulse * 6;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.restore();
    }
  }

  // Dedicated 1200x630 viral OGP poster composition
  _renderOGP(ctx, w, h, state) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(0.55, "#0f172a");
    grad.addColorStop(1, "#3b0f14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle festive lights across top
    const colors = ["#ef4444", "#facc15", "#22c55e", "#38bdf8", "#f472b6"];
    for (let i = 0; i < 24; i++) {
      const x = 25 + i * 50;
      const c = colors[i % colors.length];
      ctx.save();
      ctx.fillStyle = c;
      ctx.shadowColor = c;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(x, 22 + Math.sin(i * 0.7) * 6, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Snowflakes
    for (let i = 0; i < 50; i++) {
      ctx.fillStyle = i % 4 === 0 ? "rgba(250,204,21,0.55)" : "rgba(255,255,255,0.4)";
      ctx.beginPath();
      ctx.arc((i * 197) % w, (i * 131) % h, 2 + (i % 4), 0, Math.PI * 2);
      ctx.fill();
    }

    // Big badge
    ctx.fillStyle = "#dc2626";
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 4;
    roundRectPath(ctx, 56, 62, 520, 54, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 24px 'M PLUS Rounded 1c', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🎄 12/24-25 クリスマス限定・60秒仕分け", 316, 89);

    // Giant Title
    ctx.textAlign = "left";
    ctx.fillStyle = "#fde047";
    ctx.font = "900 50px 'M PLUS Rounded 1c', sans-serif";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#451a03";
    ctx.strokeText("クセ強サンタの", 56, 186);
    ctx.fillText("クセ強サンタの", 56, 186);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 72px 'M PLUS Rounded 1c', sans-serif";
    ctx.strokeStyle = "#b91c1c";
    ctx.lineWidth = 10;
    ctx.strokeText("無理やりプレゼント", 56, 268);
    ctx.fillText("無理やりプレゼント", 56, 268);
    ctx.strokeText("仕分け", 56, 350);
    ctx.fillText("仕分け", 56, 350);

    // Big Hero Santa on right side
    this._drawSanta(ctx, { x: 960, y: 230, scale: 2.35 }, {
      ...state,
      mode: "playing",
      feverTimer: 0,
      santaThrowTimer: 0.1,
      santaThrowDir: "right",
      santaSpeech: "",
    });
    this._drawSpeechBubble(ctx, 880, 78, "住民税は燃やせ!", "#fef08a", "#0f172a", 24);

    // Bottom conveyor preview with 3 iconic hilarious cards
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 4;
    roundRectPath(ctx, 48, 412, 1104, 158, 28);
    ctx.fill();
    ctx.stroke();

    const previewCards = [
      { item: { category: "bomb", name: "住民税通知", icon: "💸" }, x: 215 },
      { item: { category: "left", name: "RTX9090(箱)", icon: "🖥️" }, x: 475 },
      { item: { category: "center", name: "マシマシ二郎", icon: "🍜" }, x: 735 },
      { item: { category: "right", name: "ドンキの聖剣", icon: "🗡️" }, x: 995 },
    ];
    for (const pc of previewCards) {
      this._drawItemCard(ctx, { ...pc.item, uid: pc.x }, pc.x, 491, 196, 134, pc.item.category === "bomb", state, false);
    }

    // URL strip
    ctx.fillStyle = "#7dd3fc";
    ctx.font = "900 22px 'M PLUS Rounded 1c', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText("PC・スマホ無料プレイ  kota-ohno.github.io/santa-sort-panic", 1144, 605);
  }
}
