// stage.js — 余烬山脊舞台：远山剪影、晚霞低日、石台地面、两支火把、飘动的余烬火星。
// 余烬粒子由主循环每帧推进，drawStage 只负责把背景画出来。

import { CANVAS_W, CANVAS_H, GROUND_Y } from './config.js';
import { isInk } from './theme.js'; // v11：水墨主题时舞台换纸底 + 墨色

export class Embers {
  constructor() {
    this.parts = [];
    for (let i = 0; i < 46; i++) {
      this.parts.push({
        x: Math.random() * CANVAS_W,
        y: GROUND_Y - Math.random() * 420,
        s: 1 + Math.random() * 2.4,
        vy: 12 + Math.random() * 26,
        drift: (Math.random() - 0.5) * 18,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  update(dt, t) {
    for (const p of this.parts) {
      p.y -= p.vy * dt;
      p.x += (p.drift + Math.sin(t * 1.3 + p.phase) * 10) * dt;
      if (p.y < 60) { p.y = GROUND_Y - 10; p.x = Math.random() * CANVAS_W; }
    }
  }

  draw(ctx) {
    for (const p of this.parts) {
      const a = 0.35 + 0.4 * Math.abs(Math.sin(p.phase + p.y * 0.02));
      ctx.globalAlpha = a;
      // v11：水墨主题里余烬是墨点，不再是橙色火星
      ctx.fillStyle = isInk() ? '#3a3a3a' : '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function ridge(ctx, baseY, amp, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-80, CANVAS_H);
  ctx.lineTo(-80, baseY);
  for (let x = -80; x <= CANVAS_W + 80; x += 80) {
    const y = baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - Math.sin(x * 0.011 + seed * 2) * amp * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(CANVAS_W + 80, CANVAS_H);
  ctx.closePath();
  ctx.fill();
}

// 飞鸟：4 只远影，沿天空缓飞（位置只由时间决定，无状态；剪影两笔翅膀）。
function drawBirds(ctx, t) {
  ctx.save();
  ctx.strokeStyle = 'rgba(28, 14, 30, 0.85)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const x = ((i * 370 + t * 14) % 1440) - 80;
    const y = 110 + i * 38 + Math.sin(t * 0.9 + i * 2) * 8;
    const flap = Math.sin(t * 6 + i * 1.7) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 12, y - flap);
    ctx.quadraticCurveTo(x, y + 3, x, y);
    ctx.quadraticCurveTo(x, y + 3, x + 12, y - flap);
    ctx.stroke();
  }
  ctx.restore();
}

function torch(ctx, x, t, flip) {
  const sway = Math.sin(t * 2.2 + x) * 3;
  // 火把光晕呼吸：半径与亮度随时间起伏
  const glowR = 90 + Math.sin(t * 2 + x) * 8;
  const glowA = 0.45 + 0.08 * Math.sin(t * 3.1 + x);
  ctx.save();
  ctx.translate(x, GROUND_Y);
  // 火光
  const glow = ctx.createRadialGradient(0, -118, 4, 0, -118, glowR);
  glow.addColorStop(0, `rgba(255, 170, 60, ${glowA})`);
  glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, -118, glowR, 0, Math.PI * 2); ctx.fill();
  // 杆
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(-4, -96, 8, 96);
  ctx.fillStyle = '#6b4a2c';
  ctx.fillRect(-7, -104, 14, 12);
  // 火焰
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  ctx.moveTo(-9 + sway, -100);
  ctx.quadraticCurveTo(-16 + sway, -128, 0 + sway, -142 - Math.sin(t * 5 + x) * 5);
  ctx.quadraticCurveTo(16 + sway, -128, 9 + sway, -100);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(-5 + sway, -102);
  ctx.quadraticCurveTo(-8 + sway, -120, 0 + sway, -130);
  ctx.quadraticCurveTo(8 + sway, -120, 5 + sway, -102);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// v11：水墨主题的火把——墨杆 + 朱红小焰，无光晕。
function torchInk(ctx, x, t) {
  const sway = Math.sin(t * 2.2 + x) * 3;
  ctx.save();
  ctx.translate(x, GROUND_Y);
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(-4, -96, 8, 96);
  ctx.fillRect(-7, -104, 14, 12);
  ctx.fillStyle = '#b03030';
  ctx.beginPath();
  ctx.moveTo(-8 + sway, -100);
  ctx.quadraticCurveTo(-13 + sway, -124, 0 + sway, -136 - Math.sin(t * 5 + x) * 4);
  ctx.quadraticCurveTo(13 + sway, -124, 8 + sway, -100);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawStage(ctx, embers, t) {
  // v11：水墨主题——纸底、朱红印日、墨色淡洗远山、纸面地面、墨杆火把、
  // 飞鸟本来就是墨色笔画、余烬变墨点（见 Embers.draw）。
  if (isInk()) {
    ctx.fillStyle = '#e9e2cf';
    ctx.fillRect(-40, -40, CANVAS_W + 80, CANVAS_H + 80);
    ctx.fillStyle = 'rgba(176, 48, 48, 0.12)';
    ctx.beginPath(); ctx.arc(880, 330, 92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b03030';
    ctx.beginPath(); ctx.arc(880, 330, 46, 0, Math.PI * 2); ctx.fill();
    ridge(ctx, 400, 60, '#a89f88', 6.1);
    ridge(ctx, 470, 120, '#8a8474', 1.7);
    ridge(ctx, 540, 90, '#6e685a', 4.2);
    drawBirds(ctx, t);
    ctx.fillStyle = '#ddd5bf';
    ctx.fillRect(-40, GROUND_Y, CANVAS_W + 80, CANVAS_H - GROUND_Y + 40);
    ctx.fillStyle = 'rgba(58, 58, 58, 0.5)';
    ctx.fillRect(-40, GROUND_Y, CANVAS_W + 80, 3);
    ctx.strokeStyle = 'rgba(58, 58, 58, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 180; x < CANVAS_W; x += 170) {
      ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 26); ctx.lineTo(x - 24, CANVAS_H); ctx.stroke();
    }
    torchInk(ctx, 130, t);
    torchInk(ctx, 1150, t);
    embers.draw(ctx);
    return;
  }

  // 天空：深紫到橙红的黄昏渐变（左右各外扩 40px：相机缩放 + 震屏时边缘不露空白）
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#241a3d');
  sky.addColorStop(0.45, '#5b2a4a');
  sky.addColorStop(0.8, '#b5502e');
  sky.addColorStop(1, '#e07b35');
  ctx.fillStyle = sky;
  ctx.fillRect(-40, -40, CANVAS_W + 80, GROUND_Y + 44);

  // 低日
  const sun = ctx.createRadialGradient(880, 330, 8, 880, 330, 150);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  sun.addColorStop(0.25, 'rgba(255, 160, 70, 0.75)');
  sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath(); ctx.arc(880, 330, 150, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(880, 330, 46, 0, Math.PI * 2); ctx.fill();

  // 远山三层（最远一层更新、更淡，大气透视）
  ridge(ctx, 400, 60, '#4a2f5e', 6.1);
  ridge(ctx, 470, 120, '#3a2350', 1.7);
  ridge(ctx, 540, 90, '#2c1a3e', 4.2);

  // 飞鸟
  drawBirds(ctx, t);

  // 石台地面
  const ground = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_H);
  ground.addColorStop(0, '#5d4632');
  ground.addColorStop(0.12, '#4a382a');
  ground.addColorStop(1, '#2a1f18');
  ctx.fillStyle = ground;
  ctx.fillRect(-40, GROUND_Y, CANVAS_W + 80, CANVAS_H - GROUND_Y + 40);
  // 台面高光与界线
  ctx.fillStyle = 'rgba(255, 180, 100, 0.22)';
  ctx.fillRect(-40, GROUND_Y, CANVAS_W + 80, 3);
  ctx.strokeStyle = 'rgba(255, 200, 120, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(90, GROUND_Y + 2); ctx.lineTo(1190, GROUND_Y + 2); ctx.stroke();
  // 石板缝
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 180; x < CANVAS_W; x += 170) {
    ctx.beginPath(); ctx.moveTo(x, GROUND_Y + 26); ctx.lineTo(x - 24, CANVAS_H); ctx.stroke();
  }

  torch(ctx, 130, t, false);
  torch(ctx, 1150, t, true);
  embers.draw(ctx);
}
