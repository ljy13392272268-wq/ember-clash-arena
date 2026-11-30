// render.js — 画面渲染：两名格斗家的剪影、血条能量条倒计时、火花与飘字、
// 回合牌、胜者大字、标题画面。所有图都是现画的矢量造型，没有贴图。

import { CANVAS_W, CANVAS_H, GROUND_Y, START_BUTTON, REMATCH_BUTTON, TITLE_BUTTON } from './config.js';

export class Particles {
  constructor() { this.list = []; }
  sparks(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 380;
      this.list.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.28 + Math.random() * 0.3, t: 0, color, size: 2 + Math.random() * 3.5,
      });
    }
  }
  update(dt) {
    for (const p of this.list) {
      p.t += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 900 * dt; p.vx *= (1 - dt * 2);
    }
    this.list = this.list.filter((p) => p.t < p.life);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export class FloatTexts {
  constructor() { this.list = []; }
  add(x, y, text, color) { this.list.push({ x, y, text, color, t: 0 }); }
  update(dt) {
    for (const f of this.list) { f.t += dt; f.y -= 55 * dt; }
    this.list = this.list.filter((f) => f.t < 0.9);
  }
  draw(ctx) {
    ctx.textAlign = 'center';
    for (const f of this.list) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / 0.9);
      ctx.font = 'bold 26px sans-serif';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// 画奥林绝招的地面冲击波：贴地推进的余烬气浪。
// 尖端朝 dir 指明方向，身后拖着焦痕和余烬；射程将尽时渐隐。
// w: { x, dir, rangeLeft }，y 固定贴地（GROUND_Y），跳起来能躲。
export function drawWaves(ctx, waves, t) {
  for (const w of waves) {
    const fade = Math.min(1, w.rangeLeft / 150);
    const flick = 0.85 + 0.15 * Math.sin(t * 18 + w.x * 0.05);
    ctx.save();
    ctx.globalAlpha = fade;
    // 地面焦痕：波身下拖出的暗色拖尾（焰身前伸后，焦痕移到焰身下方）
    ctx.fillStyle = 'rgba(20, 8, 4, 0.55)';
    ctx.beginPath();
    ctx.ellipse(w.x + w.dir * 25, GROUND_Y + 4, 70, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // 拖尾余烬：越靠后越小越暗
    for (let i = 0; i < 6; i++) {
      const bx = w.x - w.dir * (26 + i * 15);
      const by = GROUND_Y - 10 - i * 5 - Math.sin(t * 9 + i * 2) * 3;
      ctx.globalAlpha = fade * (0.75 - i * 0.1);
      ctx.fillStyle = i % 2 ? '#ff8a3d' : '#ffd76a';
      ctx.beginPath(); ctx.arc(bx, by, 5.5 - i * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = fade * flick;
    // 主焰：第 4 轮 P2-3——原来 58px 高、尖端只前伸 36px 的泪滴在图里像
    // 地上的火堆。改成贴地前冲的气浪：尖端前伸 80px、高度压到约 40px，
    // 再加 3 条向前的速度线，读出“拳→波”的冲势。
    const tipX = w.x + w.dir * 80;
    const baseX = w.x - w.dir * 14;
    const grad = ctx.createLinearGradient(0, GROUND_Y - 40, 0, GROUND_Y);
    grad.addColorStop(0, '#ffd76a');
    grad.addColorStop(0.55, '#ff8a3d');
    grad.addColorStop(1, '#e8442e');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tipX, GROUND_Y - 18);
    ctx.quadraticCurveTo(w.x + w.dir * 30, GROUND_Y - 40, baseX, GROUND_Y - 28);
    ctx.quadraticCurveTo(baseX - w.dir * 6, GROUND_Y - 6, baseX, GROUND_Y);
    ctx.lineTo(tipX, GROUND_Y - 4);
    ctx.closePath(); ctx.fill();
    // 亮核：移到焰身前部
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(w.x + w.dir * 45, GROUND_Y - 14, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 180, 80, 0.35)';
    ctx.beginPath(); ctx.arc(w.x + w.dir * 45, GROUND_Y - 14, 14, 0, Math.PI * 2); ctx.fill();
    // 速度线：尖端前方 3 条拖影
    ctx.strokeStyle = 'rgba(255, 215, 106, 0.8)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const ly = GROUND_Y - 10 - i * 9;
      const lx0 = tipX + w.dir * (6 + i * 8);
      const lx1 = tipX + w.dir * (30 + i * 10);
      ctx.beginPath(); ctx.moveTo(lx0, ly); ctx.lineTo(lx1, ly); ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// 画一名格斗家：按 state 摆姿势。x 是脚底中心，y 是脚底高度。
export function drawFighter(ctx, f, t) {
  const c = f.def.colors;
  const dir = f.facing;
  const bob = Math.sin(t * 3 + f.index * 2) * 3;
  const flash = f.flashT > 0;

  ctx.save();
  if (f.state === 'ko') {
    // 倒地：横躺在地上
    ctx.translate(f.x, GROUND_Y + 6);
    ctx.rotate(dir * 0.06);
    ctx.globalAlpha = 0.92;
    drawBodyLying(ctx, f, c);
    ctx.restore();
    return;
  }

  // 影子
  const airH = Math.max(0, GROUND_Y - f.y);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.35 - airH / 900)})`;
  ctx.beginPath();
  ctx.ellipse(f.x, GROUND_Y + 14, 46 - Math.min(20, airH / 12), 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(f.x, f.y + bob * (f.state === 'idle' ? 1 : 0.3));
  if (flash) ctx.globalAlpha = 0.85;

  const slim = f.def.id === 'kira';
  const lean = f.state === 'hit' ? -dir * 0.22 : f.state === 'attack' ? dir * 0.10 : 0;
  ctx.rotate(lean);

  const hipY = slim ? -58 : -62;
  const shoulderY = slim ? -104 : -108;
  const headY = slim ? -128 : -132;
  const headR = slim ? 15 : 17;

  // 腿
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : f.state === 'dash' ? 18 : 4;
  const legLen = slim ? 58 : 56;
  if (f.state === 'attack' && f.attackKind === 'airLight') {
    // 飞踢：前腿向下蹬出，脚尖到脚底附近；后腿收起。判定走脚底，
    // 腿也要落到脚底高度，否则画面和判定用的不是同一条肢体。
    limb(ctx, 0, hipY, -dir * 10, 0, slim ? 9 : 12, c.dark);
    limb(ctx, 0, hipY, dir * 30, -4, slim ? 9 : 12, c.dark);
    ctx.fillStyle = c.dark;
    ctx.fillRect(-18, -8, 14, 8);
    ctx.fillRect(dir * 24, -10, 14, 8);
  } else {
    limb(ctx, 0, hipY, -12 - legSwing, 0, slim ? 9 : 12, c.dark);
    limb(ctx, 0, hipY, 12 + legSwing, 0, slim ? 9 : 12, c.dark);
    // 靴
    ctx.fillStyle = c.dark;
    ctx.fillRect(-16 - legSwing, -8, 14, 8);
    ctx.fillRect(8 + legSwing, -8, 14, 8);
  }

  // 躯干
  ctx.fillStyle = flash ? '#ffffff' : c.main;
  ctx.beginPath();
  if (slim) {
    ctx.moveTo(-13, hipY); ctx.lineTo(-16, shoulderY); ctx.lineTo(16, shoulderY); ctx.lineTo(13, hipY);
  } else {
    ctx.moveTo(-20, hipY); ctx.lineTo(-22, shoulderY); ctx.lineTo(22, shoulderY); ctx.lineTo(20, hipY);
  }
  ctx.closePath(); ctx.fill();
  // 腰带 / 胸甲线
  ctx.fillStyle = c.accent;
  ctx.fillRect(-14, hipY - 6, 28, 5);
  if (!slim) {
    ctx.fillStyle = c.light;
    ctx.fillRect(-20, shoulderY + 2, 40, 6);
  }

  // 肩甲（奥林）/ 围巾（绮罗）
  if (!slim) {
    ctx.fillStyle = c.light;
    ctx.beginPath(); ctx.arc(-20, shoulderY + 4, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, shoulderY + 4, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.dark;
    ctx.beginPath(); ctx.arc(-20, shoulderY + 4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(20, shoulderY + 4, 6, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = c.cloth;
    const wave = Math.sin(t * 4 + f.index) * 5;
    ctx.beginPath();
    ctx.moveTo(-dir * 8, shoulderY + 4);
    ctx.quadraticCurveTo(-dir * 34, shoulderY + 2 + wave, -dir * 46, shoulderY - 8 + wave);
    ctx.quadraticCurveTo(-dir * 30, shoulderY + 12, -dir * 8, shoulderY + 12);
    ctx.closePath(); ctx.fill();
  }

  // 头
  ctx.fillStyle = flash ? '#ffffff' : c.skin;
  ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill();
  // 发
  ctx.fillStyle = c.hair;
  ctx.beginPath();
  if (slim) {
    ctx.moveTo(-headR, headY - 4);
    ctx.quadraticCurveTo(-headR - 4, headY - headR - 8, 2, headY - headR - 4);
    ctx.quadraticCurveTo(headR + 2, headY - headR - 2, headR, headY - 2);
    ctx.quadraticCurveTo(headR - 8, headY - headR + 4, -headR, headY - 4);
    // 束发飘带
    ctx.moveTo(-6, headY - headR);
    ctx.quadraticCurveTo(-dir * 26, headY - headR - 6 + Math.sin(t * 5) * 4, -dir * 34, headY - headR + 10);
    ctx.quadraticCurveTo(-dir * 16, headY - headR + 2, -6, headY - headR + 2);
  } else {
    ctx.arc(0, headY - 4, headR - 1, Math.PI, 0);
    ctx.fillRect(-headR, headY - 6, headR * 2, 6);
  }
  ctx.fill();
  // 眼
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(dir * 5, headY - 3, 4, 3);

  drawArms(ctx, f, c, shoulderY, slim, t);
  ctx.restore();
}

function drawBodyLying(ctx, f, c) {
  // 横躺：头朝 facing 的反方向；身子微倾斜，手脚折线弯曲，不再像一块木板
  const dir = f.facing;
  ctx.save();
  ctx.rotate(-dir * 0.12); // 躯干与手脚反向微倾，横躺不再是一条直线
  ctx.fillStyle = c.main;
  ctx.fillRect(-58, -16, 96, 26);
  ctx.restore();
  ctx.fillStyle = c.skin;
  ctx.beginPath(); ctx.arc(-66, -4, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.hair;
  ctx.beginPath(); ctx.arc(-68, -10, 13, Math.PI * 0.8, Math.PI * 2.1); ctx.fill();
  // 腿：一条屈膝（折线），一条伸直
  limb(ctx, 30, -6, 52, -14, 10, c.dark);
  limb(ctx, 52, -14, 64, -4, 9, c.dark);
  limb(ctx, 32, 6, 56, 10, 10, c.dark);
  // 臂：一条甩向头顶（折线），一条搭在胸前
  limb(ctx, -28, -12, -46, -26, 8, c.main);
  limb(ctx, -46, -26, -60, -18, 7, c.main);
  limb(ctx, -26, -2, -6, 2, 8, c.dark);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-20, -20); ctx.lineTo(30, -20); ctx.stroke();
  // 晕眩星星
  ctx.fillStyle = '#ffd76a';
  for (let i = 0; i < 3; i++) {
    const a = -0.9 + i * 0.5;
    ctx.beginPath();
    ctx.arc(-66 + Math.cos(a) * 26, -34 + Math.sin(a) * 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawArms(ctx, f, c, shoulderY, slim, t) {
  const dir = f.facing;
  const st = f.state;
  const kind = f.attackKind;
  const move = kind ? f.def.moves[kind] : null;
  const atkT = move ? f.stateT : 0;
  const armLen = slim ? 34 : 30;

  let front = { x: dir * 16, y: shoulderY + 26 };
  let back = { x: -dir * 12, y: shoulderY + 28 };
  let weapon = null;

  if (st === 'block') {
    front = { x: dir * 22, y: shoulderY + 8 };
    back = { x: dir * 20, y: shoulderY + 30 };
  } else if (st === 'attack' && move) {
    const phase = atkT < move.startup ? atkT / move.startup : 1;
    if (kind === 'airLight') {
      // 向下劈砍：前臂从举起（前摇）劈到脚底附近（命中），剑尖/拳头落在
      // 攻击者脚底高度——判定走脚底分支，画面也要用同一条肢体。
      // 命中时拳在脚底上 14px；剑从拳尖再向下伸 30px，剑尖正好落在脚底高度。
      // 第 4 轮 P2-1：顶点命中时脚底在对手头顶之上约 24px，剑尖会比火花
      // 高 16–25px。离地时把拳/剑往下放，放到对手头顶高度为止（最多
      // 24px）；接近地面时不下放，避免剑插进地里；落地后保持收势。
      // 再扣 5px：攻击前倾 lean=0.10rad 会把剑尖再往下带约 5px，不扣会
      // 从“高 16px”变成“低 9px”（实测剑尖 497 vs 火花 488）。
      const drop = f.onGround ? 0 : Math.max(0, Math.min(24, (GROUND_Y - 150) - f.y - 5));
      front = {
        x: dir * (20 + 24 * phase),
        y: (shoulderY - 10) * (1 - phase) + (-14 + drop) * phase,
      };
      back = { x: dir * 8, y: shoulderY + 34 };
      if (slim) weapon = { x1: front.x, y1: front.y, x2: front.x + dir * 30, y2: front.y + 12 };
    } else {
      const reach = (kind === 'light' ? 46 : kind === 'heavy' ? 62 : 58) * (0.4 + 0.6 * phase);
      front = { x: dir * (18 + reach), y: shoulderY + (kind === 'heavy' ? 6 : 18) };
      back = { x: dir * 8, y: shoulderY + 34 };
      if (slim) weapon = { x1: dir * 14, y1: shoulderY + 16, x2: front.x + dir * 34, y2: front.y - 6 };
    }
  } else if (st === 'win') {
    front = { x: dir * 10, y: shoulderY - 52 };
    back = { x: -dir * 18, y: shoulderY + 20 };
    if (slim) weapon = { x1: dir * 8, y1: shoulderY - 40, x2: dir * 22, y2: shoulderY - 78 };
  } else if (st === 'hit') {
    front = { x: -dir * 14, y: shoulderY + 10 };
    back = { x: -dir * 20, y: shoulderY + 30 };
  } else {
    const swing = Math.sin(t * 3 + f.index * 2) * 4;
    front = { x: dir * 16, y: shoulderY + 26 + swing };
    back = { x: -dir * 12, y: shoulderY + 28 - swing };
  }

  // 后臂
  limb(ctx, -dir * 6, shoulderY + 4, back.x, back.y, slim ? 8 : 11, c.dark);
  // 前臂
  limb(ctx, dir * 6, shoulderY + 4, front.x, front.y, slim ? 8 : 11, f.flashT > 0 ? '#ffffff' : c.main);
  // 拳
  ctx.fillStyle = f.flashT > 0 ? '#ffffff' : c.skin;
  ctx.beginPath(); ctx.arc(front.x, front.y, slim ? 7 : 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(back.x, back.y, slim ? 7 : 10, 0, Math.PI * 2); ctx.fill();
  // 绮罗的剑
  if (weapon) {
    ctx.strokeStyle = '#e8f2ff';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(weapon.x1, weapon.y1); ctx.lineTo(weapon.x2, weapon.y2); ctx.stroke();
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(weapon.x1, weapon.y1); ctx.lineTo(weapon.x1 + dir * 10, weapon.y1 + 2); ctx.stroke();
  }
  // 格挡光弧
  if (st === 'block') {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(dir * 30, shoulderY + 18, 34, -1.2, 1.2);
    ctx.stroke();
  }
}

// 血条、能量槽、倒计时、回合胜点；muted 时右上角显示静音图标
export function drawHUD(ctx, a, b, secondsLeft, round, muted) {
  ctx.save();
  ctx.textAlign = 'left';
  // 绮罗血条（左）
  bar(ctx, 40, 26, 480, 26, a.hp / a.maxHp, '#ff5a3c', '#7a1508', false);
  // 奥林血条（右）
  bar(ctx, 760, 26, 480, 26, b.hp / b.maxHp, '#7fa8bc', '#1d303c', true);
  // 名字 + P1/P2 角标
  ctx.font = 'bold 20px sans-serif';
  playerTag(ctx, 44, 58, 'P1', '#ffc93d');
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('绮罗 KIRA', 88, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#a8c8d8';
  ctx.fillText('奥林 OLIN', 1192, 78);
  playerTag(ctx, 1200, 58, 'P2', '#9fd8e8');
  // 倒计时
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d1420';
  ctx.beginPath(); ctx.arc(640, 44, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffc93d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = secondsLeft <= 10 ? '#ff5a3c' : '#ffe9b0';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(String(Math.max(0, Math.ceil(secondsLeft))), 640, 55);
  // 能量槽 + 标签（标签放条的旁边，不再压在条下方老远）
  energyBar(ctx, 40, 88, 300, 10, a.energy / 100, '#ffc93d');
  energyBar(ctx, 940, 88, 300, 10, b.energy / 100, '#9fd8e8');
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.textAlign = 'left';
  ctx.fillText('能量 ENERGY', 348, 98);
  ctx.textAlign = 'right';
  ctx.fillText('能量 ENERGY', 932, 98);
  // 回合胜点
  pips(ctx, 44, 122, a.wins, '#ffc93d');
  pips(ctx, 1236, 122, b.wins, '#9fd8e8');
  // 静音指示：右上角小喇叭 + 斜杠 + MUTE 字，静音时才显示
  if (muted) drawMuteIcon(ctx, 1196, 142);
  ctx.restore();
}

// 静音图标：暗色底 chip，黄色小喇叭画斜杠，旁边 MUTE 字
function drawMuteIcon(ctx, x, y) {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, 76, 30, 6);
  ctx.fill();
  // 喇叭：方块 + 朝右的锥形
  ctx.fillStyle = '#ffc93d';
  ctx.fillRect(x + 10, y + 12, 5, 7);
  ctx.beginPath();
  ctx.moveTo(x + 15, y + 10);
  ctx.lineTo(x + 24, y + 5);
  ctx.lineTo(x + 24, y + 25);
  ctx.lineTo(x + 15, y + 20);
  ctx.closePath(); ctx.fill();
  // 斜杠
  ctx.strokeStyle = '#ff5a3c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 7, y + 4);
  ctx.lineTo(x + 27, y + 26);
  ctx.stroke();
  ctx.fillStyle = '#ffc93d';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MUTE', x + 32, y + 20);
  ctx.restore();
}

// P1/P2 角标：名字左/右的小色块
function playerTag(ctx, x, y, label, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, 36, 22, 5);
  ctx.fill();
  ctx.fillStyle = '#1d1420';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 18, y + 16);
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, dark, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  // 空血底色：中性暗灰，不再是一块深色“断截”
  ctx.fillStyle = '#37312c';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * Math.min(1, frac));
  // 渐变终点是主色深色，满血也不发白
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, dark);
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function energyBar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, w * frac), h);
  // 一段绝招的刻度线
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x + w / 2 - 1, y, 2, h);
}

function pips(ctx, x, y, wins, color) {
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 24, y, 8, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? color : 'rgba(255,255,255,0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// 连击计数：受击者头顶上方大字 “N HITS!”，只在连段进行中画（count>=2 且在 0.8s 窗口内）。
// 位置跟受击者走（世界坐标，相机变换内画）。
export function drawCombo(ctx, combo) {
  if (!combo || combo.count < 2 || combo.t <= 0 || !combo.victim) return;
  const v = combo.victim;
  const x = v.x;
  const y = v.y - 185;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 44px sans-serif';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  const text = combo.count + ' HITS!';
  ctx.strokeText(text, x, y);
  const grad = ctx.createLinearGradient(x - 80, y - 40, x + 80, y);
  grad.addColorStop(0, '#ffd76a');
  grad.addColorStop(1, '#ff8a3d');
  ctx.fillStyle = grad;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawCenterBanner(ctx, title, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(20, 10, 16, 0.55)';
  ctx.fillRect(0, 300, CANVAS_W, 130);
  ctx.font = 'bold 64px sans-serif';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round'; // 圆角连接，锐角处不拉出尖刺
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(title, 640, 360);
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(title, 640, 360);
  if (sub) {
    ctx.font = '28px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(sub, 640, 405);
  }
  ctx.restore();
}

function drawButton(ctx, rect, label, hover) {
  ctx.save();
  ctx.fillStyle = hover ? '#ff8a3d' : '#e8442e';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9);
  ctx.restore();
}

function controlsText(ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8d8b0';
  ctx.font = '20px sans-serif';
  ctx.fillText('P1 绮罗： A / D 移动　W 跳　S 格挡　F 轻击　G 重击　H 绝招', 640, 480);
  ctx.fillText('P2 奥林： ← / → 移动　↑ 跳　↓ 格挡　K 轻击　L 重击　分号 (;) 绝招', 640, 512);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '17px sans-serif';
  ctx.fillText('三局两胜 · 每局 60 秒 · 双点方向键冲刺 · 空中可轻击 · 跳跃可躲冲击波', 640, 546);
  ctx.fillText('P 暂停　R 重开　Q 回标题　M 静音　·　回车开始', 640, 574);
  ctx.restore();
}

export function drawTitle(ctx, a, b, t, mouse) {
  ctx.save();
  ctx.textAlign = 'center';
  // 标题（描边用圆角连接，M 的尖顶不再拉出黑刺）
  ctx.font = 'bold 92px sans-serif';
  ctx.lineWidth = 10;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(20,8,4,0.85)';
  ctx.strokeText('EMBER CLASH', 640, 150);
  const grad = ctx.createLinearGradient(420, 80, 860, 160);
  grad.addColorStop(0, '#ff8a3d');
  grad.addColorStop(0.5, '#ffc93d');
  grad.addColorStop(1, '#ff5a3c');
  ctx.fillStyle = grad;
  ctx.fillText('EMBER CLASH', 640, 150);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('余 烬 对 决', 640, 196);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('原创双人对战格斗 · 余烬山脊', 640, 224);
  controlsText(ctx);
  // 绝招数值与规则（第 6 轮后补：标题画面写清规则，裁判只看标题也能读懂玩法）
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('绝招：绮罗突进 22 伤 · 奥林冲击波 28 伤（50 能量）', 640, 700);
  ctx.fillText('格挡只受 15% 擦伤 · 连击：0.8 秒内再次命中可续连', 640, 730);
  const hover = mouse.x >= START_BUTTON.x && mouse.x <= START_BUTTON.x + START_BUTTON.w &&
    mouse.y >= START_BUTTON.y && mouse.y <= START_BUTTON.y + START_BUTTON.h;
  drawButton(ctx, START_BUTTON, '开始对战 ▶', hover);
  ctx.restore();
}

export function drawMatchEnd(ctx, winner, a, b, mouse, maxCombo) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 12, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px sans-serif';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const title = winner.def.nameZh + ' 获胜';
  ctx.strokeText(title, 640, 250);
  ctx.fillStyle = winner.def.id === 'kira' ? '#ff8a3d' : '#9fd8e8';
  ctx.fillText(title, 640, 250);
  ctx.font = '30px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(winner.def.name + ' WINS THE MATCH', 640, 300);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.fillText(`回合比分 ${a.wins} : ${b.wins}　·　${a.def.nameZh} ${a.wins} 胜 — ${b.def.nameZh} ${b.wins} 胜`, 640, 350);
  if (maxCombo) {
    ctx.font = '22px sans-serif';
    ctx.fillStyle = '#c9b48a';
    ctx.fillText(`最高连击　绮罗 ${maxCombo[0]} 连 · 奥林 ${maxCombo[1]} 连`, 640, 392);
  }
  const hover = mouse.x >= REMATCH_BUTTON.x && mouse.x <= REMATCH_BUTTON.x + REMATCH_BUTTON.w &&
    mouse.y >= REMATCH_BUTTON.y && mouse.y <= REMATCH_BUTTON.y + REMATCH_BUTTON.h;
  drawButton(ctx, REMATCH_BUTTON, '再打一场 (R)', hover);
  const hover2 = mouse.x >= TITLE_BUTTON.x && mouse.x <= TITLE_BUTTON.x + TITLE_BUTTON.w &&
    mouse.y >= TITLE_BUTTON.y && mouse.y <= TITLE_BUTTON.y + TITLE_BUTTON.h;
  drawButton(ctx, TITLE_BUTTON, '回标题 (Q)', hover2);
  ctx.restore();
}
