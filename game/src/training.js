// training.js — 训练场（最小版）：假人对手 + 帧数据表 + 输入历史 + 无限计时。
// 复用对打渲染与判定；假人不攻击，↓ 格挡、↑ 跳；Q 回标题。
// v11 新增：选人/训练/画风三项里的训练视图。

import { OLIN } from './config.js';

export function createTrainingState() {
  return { frame: 0, history: [], dummyJumpHeld: false };
}

// 按键标签：输入历史里显示的按键名。
export const KEY_LABELS = {
  KeyF: 'F 轻击', KeyG: 'G 重击', KeyH: 'H 绝招',
  KeyW: 'W 跳', KeyA: 'A 左移', KeyD: 'D 右移', KeyS: 'S 格挡', KeyV: 'V 投技',
  KeyN: 'N 投技',
  ArrowLeft: '← 左移', ArrowRight: '→ 右移', ArrowUp: '↑ 跳',
  ArrowDown: '↓ 格挡', KeyK: 'K 轻击', KeyL: 'L 重击', Semicolon: '; 绝招',
};

// 帧数据表：P1 角色的 5 招 + 奥林冲击波（第 6 行，合并版加投技）；时间换算成帧（×60）。
// ON BLOCK 是格挡硬直帧数；REACH 是像素；DMG 是伤害。
export function frameRows(def) {
  const f = (s) => Math.round(s * 60);
  const m = def.moves;
  const w = OLIN.moves.special;
  return [
    { name: '轻击', startup: f(m.light.startup), active: f(m.light.active), recovery: f(m.light.recovery), onBlock: f(m.light.blockstun), reach: m.light.range, dmg: m.light.damage },
    { name: '重击', startup: f(m.heavy.startup), active: f(m.heavy.active), recovery: f(m.heavy.recovery), onBlock: f(m.heavy.blockstun), reach: m.heavy.range, dmg: m.heavy.damage },
    { name: '绝招', startup: f(m.special.startup), active: f(m.special.active), recovery: f(m.special.recovery), onBlock: f(m.special.blockstun), reach: m.special.range, dmg: m.special.damage },
    { name: '空中轻击', startup: f(m.airLight.startup), active: f(m.airLight.active), recovery: f(m.airLight.recovery), onBlock: f(m.airLight.blockstun), reach: m.airLight.range, dmg: m.airLight.damage },
    { name: '投技', startup: f(m.throw.startup), active: f(m.throw.active), recovery: f(m.throw.recovery), onBlock: f(m.throw.blockstun), reach: m.throw.range, dmg: m.throw.damage },
    { name: '冲击波·绝招', startup: f(w.startup), active: '—', recovery: f(w.recovery), onBlock: f(0.34), reach: 560, dmg: w.damage },
  ];
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 8, 14, 0.66)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// 训练覆盖层：左上帧数据表 + 右上输入历史 + 底部提示；画在 HUD 之下、
// 对打画面之上（半透明底，字盖在天上，不挡判定）。
export function drawTrainingOverlay(ctx, game) {
  const a = game.a;
  const b = game.b;
  const t = game.training;
  ctx.save();

  // 左：帧数据表（列宽按 14px 字算过：STARTUP 55 / ACTIVE 47 / RECOVERY 62 /
  // ON BLOCK 62 / REACH 39 / DMG 23，列间距 ≥ 7px，不再挤成 REACBMG）
  panel(ctx, 16, 140, 480, 244); // 6 行：5 招 + 冲击波，行距 26
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`帧数据 FRAME DATA · ${a.def.nameZh} ${a.def.name}`, 32, 166);
  const cols = [32, 140, 205, 262, 336, 404, 452];
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#c9b48a';
  const heads = ['招式', 'STARTUP', 'ACTIVE', 'RECOVERY', 'ON BLOCK', 'REACH', 'DMG'];
  heads.forEach((h, i) => ctx.fillText(h, cols[i], 192));
  const rows = frameRows(a.def);
  rows.forEach((r, i) => {
    const y = 218 + i * 26;
    ctx.fillStyle = i % 2 ? '#e8d8b0' : '#ffe9b0';
    ctx.font = '15px sans-serif';
    ctx.fillText(r.name, cols[0], y);
    ctx.fillText(String(r.startup), cols[1], y);
    ctx.fillText(String(r.active), cols[2], y);
    ctx.fillText(String(r.recovery), cols[3], y);
    ctx.fillText(String(r.onBlock), cols[4], y);
    ctx.fillText(String(r.reach), cols[5], y);
    ctx.fillText(String(r.dmg), cols[6], y);
  });

  // 右：输入历史 + 假人状态（面板加高到 240：8 行历史行距 18，状态行放最下，不压历史行）
  panel(ctx, 824, 140, 440, 240);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('输入历史 INPUT · 最近 8 次', 840, 166);
  ctx.font = '15px sans-serif';
  if (t.history.length === 0) {
    ctx.fillStyle = '#c9b48a';
    ctx.fillText('按任意出招键，记录出现在这里', 840, 218);
  } else {
    t.history.slice(-8).forEach((h, i) => {
      ctx.fillStyle = '#e8d8b0';
      ctx.fillText(`f${String(h.frame).padStart(4, '0')}  ${h.label}`, 840, 212 + i * 18);
    });
  }
  ctx.fillStyle = b.blocking ? '#9fdcff' : '#c9b48a';
  ctx.font = '16px sans-serif';
  ctx.fillText(`假人：${b.blocking ? '格挡中' : b.state === 'jump' ? '跳跃' : '待机'}（↓ 格挡 · ↑ 跳）`, 840, 364);

  // 底部提示
  ctx.textAlign = 'center';
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.fillText('训练场 TRAINING · 计时无限 · 假人不攻击 · 假人倒地后自动重置 · Q 回标题', 640, 772);
  ctx.restore();
}
