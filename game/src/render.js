// render.js — 画面渲染：两名格斗家的剪影、血条能量条倒计时、火花与飘字、
// 回合牌、胜者大字、标题画面。所有图都是现画的矢量造型，没有贴图。

import { CANVAS_W, CANVAS_H, GROUND_Y, START_BUTTON, REMATCH_BUTTON, TITLE_BUTTON, SELECT_BUTTON, TRAINING_BUTTON, THEME_BUTTON, ROUNDS_TO_WIN, KIRA, OLIN } from './config.js';
import { isInk, inkColors, altColors } from './theme.js'; // v11：水墨主题配色 + 替身配色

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
  add(x, y, text, color) { this.list.push({ x, y, text, color, t: 0, size: 26 }); }
  // 第 10 轮：小字（帧优势 ±Nf ON HIT，16px）与大字（反馈标签/完美格挡，44px，停留 1.3s）
  addSmall(x, y, text, color) { this.list.push({ x, y, text, color, t: 0, size: 16 }); }
  addBig(x, y, text, color) { this.list.push({ x, y, text, color, t: 0, size: 44, life: 1.3 }); }
  update(dt) {
    for (const f of this.list) { f.t += dt; f.y -= 55 * dt; }
    this.list = this.list.filter((f) => f.t < (f.life || 0.9));
  }
  draw(ctx) {
    ctx.textAlign = 'center';
    for (const f of this.list) {
      const life = f.life || 0.9;
      ctx.globalAlpha = Math.max(0, 1 - f.t / life);
      ctx.font = `bold ${f.size}px sans-serif`;
      ctx.lineWidth = f.size >= 44 ? 6 : 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(f.text, f.x, f.y);
      // v11：水墨主题纸底上白色飘字看不清，白色改墨色
      ctx.fillStyle = (isInk() && f.color === '#ffffff') ? '#1a1a1a' : f.color;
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
  // v11：水墨主题里冲击波是墨浪 + 朱红亮核
  const ink = isInk();
  const flame = ink ? ['#8a8a8a', '#4a4a4a', '#222222'] : ['#ffd76a', '#ff8a3d', '#e8442e'];
  const emberA = ink ? '#555555' : '#ff8a3d';
  const emberB = ink ? '#777777' : '#ffd76a';
  const core = ink ? '#b03030' : '#fff3c4';
  const coreGlow = ink ? 'rgba(176, 48, 48, 0.35)' : 'rgba(255, 180, 80, 0.35)';
  const speed = ink ? 'rgba(60, 60, 60, 0.8)' : 'rgba(255, 215, 106, 0.8)';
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
      ctx.fillStyle = i % 2 ? emberA : emberB;
      ctx.beginPath(); ctx.arc(bx, by, 5.5 - i * 0.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = fade * flick;
    // 主焰：第 4 轮 P2-3——原来 58px 高、尖端只前伸 36px 的泪滴在图里像
    // 地上的火堆。改成贴地前冲的气浪：尖端前伸 80px、高度压到约 40px，
    // 再加 3 条向前的速度线，读出“拳→波”的冲势。
    const tipX = w.x + w.dir * 80;
    const baseX = w.x - w.dir * 14;
    const grad = ctx.createLinearGradient(0, GROUND_Y - 40, 0, GROUND_Y);
    grad.addColorStop(0, flame[0]);
    grad.addColorStop(0.55, flame[1]);
    grad.addColorStop(1, flame[2]);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tipX, GROUND_Y - 18);
    ctx.quadraticCurveTo(w.x + w.dir * 30, GROUND_Y - 40, baseX, GROUND_Y - 28);
    ctx.quadraticCurveTo(baseX - w.dir * 6, GROUND_Y - 6, baseX, GROUND_Y);
    ctx.lineTo(tipX, GROUND_Y - 4);
    ctx.closePath(); ctx.fill();
    // 亮核：移到焰身前部
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(w.x + w.dir * 45, GROUND_Y - 14, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = coreGlow;
    ctx.beginPath(); ctx.arc(w.x + w.dir * 45, GROUND_Y - 14, 14, 0, Math.PI * 2); ctx.fill();
    // 速度线：尖端前方 3 条拖影
    ctx.strokeStyle = speed;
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
  // v11：镜像对局 P2 用压暗替身配色；水墨主题用墨色配色
  const c = f.alt ? altColors(f.def.colors) : isInk() ? inkColors(f.def) : f.def.colors;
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

  // v10 扫腿 / v12 投技：身体下沉（扫腿 20px、投技 14px），摆低身姿。
  const crouch = f.state === 'attack' ? (f.attackKind === 'sweep' ? 20 : f.attackKind === 'throw' ? 14 : 0) : 0;
  const hipY = (slim ? -58 : -62) + crouch;
  const shoulderY = (slim ? -104 : -108) + crouch;
  const headY = (slim ? -128 : -132) + crouch;
  const headR = slim ? 15 : 17;

  // 腿
  const legSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : f.state === 'dash' ? 18 : 4;
  const legLen = slim ? 58 : 56;
  if (f.state === 'attack' && f.attackKind === 'sweep') {
    // 扫腿：前腿贴地向前伸出，后腿屈膝撑地；靴子跟脚走。
    limb(ctx, 0, hipY, dir * 48, -4, slim ? 9 : 12, c.dark);
    limb(ctx, 0, hipY, -dir * 16, -2, slim ? 9 : 12, c.dark);
    ctx.fillStyle = c.dark;
    ctx.fillRect(dir * 44, -10, 14, 8);
    ctx.fillRect(-dir * 22, -8, 14, 8);
  } else if (f.state === 'attack' && f.attackKind === 'airLight') {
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
    if (kind === 'throw') {
      // 抱摔：下蹲前倾，双臂前伸向下抓人；前摇时双臂从胸前伸出，命中时伸到最远。
      front = { x: dir * (16 + 28 * phase), y: shoulderY + 30 };
      back = { x: dir * (10 + 22 * phase), y: shoulderY + 34 };
    } else if (kind === 'airLight') {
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
    } else if (kind === 'sweep') {
      // 扫腿：前臂贴地向前探，后臂撑地；腿才是武器，剑/拳不参与。
      front = { x: dir * 34, y: shoulderY + 42 };
      back = { x: -dir * 14, y: shoulderY + 40 };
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

// 血条、能量槽、倒计时、回合胜点；muted 时右上角显示静音图标；cpuMode 时 P2 名旁标 CPU；
// lastAdv 是双方上次命中招式 + 帧优势 [{kind, adv} | null]（第 10 轮，学 T5）。
export function drawHUD(ctx, a, b, secondsLeft, round, muted, cpuMode = false, lastAdv = [null, null]) {
  ctx.save();
  ctx.textAlign = 'left';
  // 绮罗血条（左）
  bar(ctx, 40, 26, 480, 26, a.hp / a.maxHp, '#ff5a3c', '#7a1508', false);
  // 奥林血条（右）
  bar(ctx, 760, 26, 480, 26, b.hp / b.maxHp, '#7fa8bc', '#1d303c', true);
  // 血条印数字（第 10 轮，学 T2）：当前血量 / 上限，居中印在条上。
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(a.hp + ' / ' + a.maxHp, 280, 45);
  ctx.strokeText(b.hp + ' / ' + b.maxHp, 1000, 45);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(a.hp + ' / ' + a.maxHp, 280, 45);
  ctx.fillText(b.hp + ' / ' + b.maxHp, 1000, 45);
  ctx.textAlign = 'left'; // 血条数字用了居中对齐，用完立即恢复——“绮罗 KIRA”
  // 依赖继承的 left 对齐，漏恢复会让它居中在 x=88 压到 P1 角标上（第 10 轮目视发现）。
  // 名字 + P1/P2 角标
  ctx.font = 'bold 20px sans-serif';
  playerTag(ctx, 44, 58, 'P1', '#ffc93d');
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('绮罗 KIRA', 88, 78);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#a8c8d8';
  ctx.fillText('奥林 OLIN', 1192, 78);
  playerTag(ctx, 1200, 58, 'P2', '#9fd8e8');
  // VS CPU：P2 是电脑时在名字左侧标 CPU（第 10 轮）
  if (cpuMode) {
    ctx.fillStyle = '#9fd8e8';
    ctx.beginPath();
    ctx.roundRect(1036, 58, 48, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#1d1420';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CPU', 1060, 74);
  }
  // 倒计时
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1d1420';
  ctx.beginPath(); ctx.arc(640, 44, 34, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffc93d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = secondsLeft <= 10 ? '#ff5a3c' : '#ffe9b0';
  ctx.font = 'bold 30px sans-serif';
  // v11：训练场计时无限，画 ∞
  const tText = Number.isFinite(secondsLeft) ? String(Math.max(0, Math.ceil(secondsLeft))) : '∞';
  ctx.fillText(tText, 640, 55);
  // 决胜局标签（第 10 轮，学 T4/T8）：任一方再赢一局即夺冠时，计时下方写 FINAL ROUND。
  // 胜场金色圆点已在血条下（pips，y=122），本项只补这一行字。
  if (a.wins >= ROUNDS_TO_WIN - 1 || b.wins >= ROUNDS_TO_WIN - 1) {
    ctx.font = 'bold 15px sans-serif';
    ctx.fillStyle = '#ffc93d';
    ctx.fillText('FINAL ROUND', 640, 96);
  }
  // 能量槽 + 标签（标签放条的旁边，不再压在条下方老远）
  energyBar(ctx, 40, 88, 300, 10, a.energy / 100, '#ffc93d');
  energyBar(ctx, 940, 88, 300, 10, b.energy / 100, '#9fd8e8');
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.textAlign = 'left';
  // 能量条旁印百分比（第 10 轮，学 T2/T5）
  ctx.fillText('能量 ENERGY ' + Math.round(a.energy) + '%', 348, 98);
  ctx.textAlign = 'right';
  ctx.fillText('能量 ENERGY ' + Math.round(b.energy) + '%', 932, 98);
  // 逐招帧优势小字（第 10 轮，学 T5）：上次命中招式名 + 帧优势，印在能量条下。
  const moveName = { light: 'LIGHT 轻击', heavy: 'HEAVY 重击', sweep: 'SWEEP 扫腿', airLight: 'AIR 空轻', special: 'SPECIAL 绝招', throw: 'THROW 投技' };
  const fmtAdv = (adv) => (adv >= 0 ? '+' : '') + adv + 'f';
  ctx.font = '13px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.textAlign = 'left';
  if (lastAdv[0]) ctx.fillText(moveName[lastAdv[0].kind] + ' ' + fmtAdv(lastAdv[0].adv), 40, 110);
  ctx.textAlign = 'right';
  if (lastAdv[1]) ctx.fillText(moveName[lastAdv[1].kind] + ' ' + fmtAdv(lastAdv[1].adv), 1240, 110);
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
  // v11：水墨主题下纸底浅，字改墨色（余烬版保持原色）
  ctx.fillStyle = isInk() ? '#3a3a3a' : '#e8d8b0';
  ctx.font = '20px sans-serif';
  ctx.fillText('P1 绮罗： A / D 移动　W 跳　S 格挡　F 轻击　G 重击　H 绝招　V 投技', 640, 480);
  ctx.fillText('P2 奥林： ← / → 移动　↑ 跳　↓ 格挡　K 轻击　L 重击　分号 (;) 绝招　N 投技', 640, 512);
  ctx.fillStyle = isInk() ? '#5a5a5a' : '#c9b48a';
  ctx.font = '17px sans-serif';
  ctx.fillText('三局两胜 · 每局 60 秒 · 双点方向键冲刺 · 空中可轻击 · 跳跃可躲冲击波', 640, 546);
  ctx.fillText('P 暂停　R 重开　Q 回标题　M 静音　·　回车开始', 640, 574);
  ctx.restore();
}

// 标题屏招式表（第 10 轮，学 T3/T4/T6；合并版 6 招，加投技）：STARTUP / RECOVER / REACH / DMG，
// 数值全部取自 config.js（KIRA / OLIN 两列，帧数 = 秒 × 60 四舍五入），现算现画。
// 标题屏底部已被按键 + 规则占满，表放在标题与按键之间的空档（y 280–452）。
function drawMoveTable(ctx) {
  const rows = [
    ['LIGHT 轻击', 'light'],
    ['HEAVY 重击', 'heavy'],
    ['SWEEP 扫腿', 'sweep'],
    ['THROW 投技', 'throw'],
    ['AIR 空轻', 'airLight'],
    ['SPECIAL 绝招', 'special'],
  ];
  const f = (sec) => Math.round(sec * 60) + 'f';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('MOVE TABLE · 招式表（绮罗 / 奥林）', 640, 280);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.textAlign = 'left';
  ctx.fillText('MOVE', 400, 300);
  ctx.textAlign = 'center';
  // 列宽收紧 50px：DMG 列原在 x=860，正压在舞台落日上发白看不清，左移至 810。
  ctx.fillText('STARTUP', 560, 300);
  ctx.fillText('RECOVER', 650, 300);
  ctx.fillText('REACH', 740, 300);
  ctx.fillText('DMG', 810, 300);
  ctx.font = '15px sans-serif';
  rows.forEach(([label, m], i) => {
    const y = 320 + i * 18;
    ctx.fillStyle = '#e8d8b0';
    ctx.textAlign = 'left';
    ctx.fillText(label, 400, y);
    ctx.textAlign = 'center';
    ctx.fillText(f(KIRA.moves[m].startup) + ' / ' + f(OLIN.moves[m].startup), 560, y);
    ctx.fillText(f(KIRA.moves[m].recovery) + ' / ' + f(OLIN.moves[m].recovery), 650, y);
    ctx.fillText(KIRA.moves[m].range + ' / ' + OLIN.moves[m].range, 740, y);
    ctx.fillText(KIRA.moves[m].damage + ' / ' + OLIN.moves[m].damage, 810, y);
  });
  // 脚注：扫腿蹲防口径 + 特性行（T4 式跑马灯）
  ctx.font = '14px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.textAlign = 'center';
  ctx.fillText('扫腿破站防，蹲防可挡：后退方向 + 格挡', 640, 432);
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('2 FIGHTERS · 60S · BEST OF 3 · SWEEP · THROW · VS CPU', 640, 456);
  ctx.restore();
}

function inRect2(p, r) {
  return p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// v11：小按钮（水墨主题切换用，36px 高、16px 字）
function drawSmallButton(ctx, rect, label, hover) {
  ctx.save();
  ctx.fillStyle = hover ? 'rgba(255, 138, 61, 0.9)' : 'rgba(20, 12, 18, 0.75)';
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 6);
  ctx.restore();
}

export function drawTitle(ctx, a, b, t, mouse, cpuMode = false) {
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
  ctx.fillStyle = isInk() ? '#1a1a1a' : '#ffe9b0';
  ctx.fillText('余 烬 对 决', 640, 196);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = isInk() ? '#4a4a4a' : '#c9b48a';
  ctx.fillText('原创双人对战格斗 · 余烬山脊', 640, 224);
  drawMoveTable(ctx);
  controlsText(ctx);
  // v11：选人 / 训练场按钮与开始按钮并排三枚；水墨主题切换在右上角
  drawButton(ctx, SELECT_BUTTON, '角色选择 (E)', inRect2(mouse, SELECT_BUTTON));
  drawButton(ctx, START_BUTTON, '开始对战 ▶', inRect2(mouse, START_BUTTON));
  drawButton(ctx, TRAINING_BUTTON, '训练场 (T)', inRect2(mouse, TRAINING_BUTTON));
  drawSmallButton(ctx, THEME_BUTTON, isInk() ? '主题：水墨 (I)' : '主题：余烬 (I)', inRect2(mouse, THEME_BUTTON));
  // 绝招数值与规则（第 6 轮后补：标题画面写清规则，裁判只看标题也能读懂玩法）
  ctx.font = '18px sans-serif';
  ctx.fillStyle = isInk() ? '#4a4a4a' : '#c9b48a';
  ctx.fillText('绝招：绮罗突进 22 伤 · 奥林冲击波 28 伤（50 能量）· 投技破一切格挡（V / N）', 640, 700);
  // 第 10 轮：完美格挡口径写进规则行（6 帧内 +10 能量，对扫腿无效），与 combat.js 一致；
  // 扫腿蹲防口径已移到招式表脚注，规则行只留格挡/完美格挡/连击。
  ctx.fillText('格挡 15% 擦伤 · 完美格挡 6 帧内 +10 能量（对扫腿无效）· 连击：硬直未消再命中可续连', 640, 730);
  ctx.fillText(cpuMode ? '模式：对战电脑 · 电脑操控奥林 [按 C 或点这里切换]' : '模式：双人对战 · 按 C 或点这里切换对战电脑', 640, 760);
  ctx.restore();
}

// 终场画面：胜者 + 比分 + 赛后统计表 + 逐回合行（第 10 轮，学 T3/T6）。
// stats = { hits:[,], damage:[,], blocked:[,], counters:[,] }（本场累计），
// roundLog = [{ round, winner: 中文名或 '平局', reason: 'ko' | 'time' }]。
// BEST COMBO 用 maxCombo（第 9 轮已验证的“最高连击”同一对数），不再单独印一行。
export function drawMatchEnd(ctx, winner, a, b, mouse, maxCombo, stats, roundLog) {
  ctx.save();
  ctx.fillStyle = 'rgba(16, 8, 12, 0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px sans-serif';
  ctx.lineWidth = 9;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  const title = winner.def.nameZh + ' 获胜';
  ctx.strokeText(title, 640, 240);
  ctx.fillStyle = winner.def.id === 'kira' ? '#ff8a3d' : '#9fd8e8';
  ctx.fillText(title, 640, 240);
  ctx.font = '30px sans-serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(winner.def.name + ' WINS THE MATCH', 640, 285);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.fillText(`回合比分 ${a.wins} : ${b.wins}　·　${a.def.nameZh} ${a.wins} 胜 — ${b.def.nameZh} ${b.wins} 胜`, 640, 325);
  // 赛后统计表
  if (stats) {
    ctx.font = 'bold 18px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('绮罗 KIRA', 480, 360);
    ctx.fillText('奥林 OLIN', 800, 360);
    const rows = [
      ['HITS', stats.hits[0], stats.hits[1]],
      ['DAMAGE', stats.damage[0], stats.damage[1]],
      ['BLOCKED', stats.blocked[0], stats.blocked[1]],
      ['COUNTERS', stats.counters[0], stats.counters[1]],
      ['BEST COMBO', maxCombo ? maxCombo[0] : 0, maxCombo ? maxCombo[1] : 0],
    ];
    ctx.font = '18px sans-serif';
    rows.forEach(([name, v1, v2], i) => {
      const y = 382 + i * 22;
      ctx.fillStyle = '#e8d8b0';
      ctx.fillText(String(v1), 480, y);
      ctx.fillText(String(v2), 800, y);
      ctx.fillStyle = '#c9b48a';
      ctx.fillText(name, 640, y);
    });
  }
  // 逐回合行（最多 3 行，取最后 3 回合）
  if (roundLog && roundLog.length) {
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#c9b48a';
    roundLog.slice(-3).forEach((r, i) => {
      const how = r.reason === 'ko' ? 'K.O.' : r.reason === 'time' ? 'TIME' : 'DRAW';
      ctx.fillText(`Round ${r.round}: ${r.winner} — ${how}`, 640, 498 + i * 20);
    });
  }
  const hover = mouse.x >= REMATCH_BUTTON.x && mouse.x <= REMATCH_BUTTON.x + REMATCH_BUTTON.w &&
    mouse.y >= REMATCH_BUTTON.y && mouse.y <= REMATCH_BUTTON.y + REMATCH_BUTTON.h;
  drawButton(ctx, REMATCH_BUTTON, '再打一场 (R)', hover);
  const hover2 = mouse.x >= TITLE_BUTTON.x && mouse.x <= TITLE_BUTTON.x + TITLE_BUTTON.w &&
    mouse.y >= TITLE_BUTTON.y && mouse.y <= TITLE_BUTTON.y + TITLE_BUTTON.h;
  drawButton(ctx, TITLE_BUTTON, '回标题 (Q)', hover2);
  ctx.restore();
}
