// select.js — 角色选择屏：两名角色卡（属性条 + 一句话介绍 + 招式简介），
// P1/P2 各选一边；Enter 开打，Esc 返回。不做新角色。
// v11 新增：选人/训练/画风三项里的选人屏。

import { KIRA, OLIN } from './config.js';

export const SELECT_DEFS = [KIRA, OLIN];

export const SELECT_INTRO = {
  kira: '快攻剑客：剑如疾风，连段如潮。',
  olin: '重装斗士：拳沉如山，冲击波开路。',
};

export function createSelectState() {
  return { p1: 0, p2: 1, p1Locked: false, p2Locked: false };
}

// 角色卡布局（画布 1280x800）：两名展示角色站左右两侧地上，
// 两张卡在中间；P1/P2 角标钉在各自选中的卡顶上。
export const SELECT_CARDS = [
  { x: 300, y: 150, w: 330, h: 400 },
  { x: 650, y: 150, w: 330, h: 400 },
];
export const SELECT_FIGHTER_X = [230, 1050];

function statBars(def) {
  const m = def.moves;
  return [
    { label: '速度 SPD', v: def.walkSpeed / 300 },
    { label: '力量 PWR', v: ((m.light.damage + m.heavy.damage + m.special.damage) / 3) / 20 },
    { label: '血量 HP', v: def.hp / 120 },
  ];
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 12);
}

export function drawSelect(ctx, sel) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(16, 8, 12, 0.55)';
  ctx.fillRect(0, 0, 1280, 800);

  ctx.font = 'bold 54px sans-serif';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText('角色选择', 640, 100);
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('角色选择', 640, 100);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#c9b48a';
  ctx.fillText('CHARACTER SELECT', 640, 130);

  for (let i = 0; i < 2; i++) {
    const def = SELECT_DEFS[i];
    const card = SELECT_CARDS[i];
    const chosenBy = [
      sel.p1 === i ? 0 : -1,
      sel.p2 === i ? 1 : -1,
    ].filter((p) => p >= 0);
    const locked = (sel.p1 === i && sel.p1Locked) || (sel.p2 === i && sel.p2Locked);
    // 卡面
    ctx.fillStyle = 'rgba(20, 12, 18, 0.72)';
    ctx.beginPath();
    ctx.roundRect(card.x, card.y, card.w, card.h, 12);
    ctx.fill();
    ctx.lineWidth = chosenBy.length ? 4 : 2;
    ctx.strokeStyle = chosenBy.includes(0) && chosenBy.includes(1) ? '#ffd76a'
      : chosenBy.includes(0) ? '#ffc93d'
      : chosenBy.includes(1) ? '#9fd8e8' : 'rgba(255,255,255,0.35)';
    ctx.stroke();
    // 名字 + 称号 + 介绍
    ctx.fillStyle = '#ffe9b0';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(`${def.nameZh} ${def.name}`, card.x + card.w / 2, card.y + 52);
    ctx.font = '19px sans-serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(def.title, card.x + card.w / 2, card.y + 84);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#e8d8b0';
    ctx.fillText(SELECT_INTRO[def.id], card.x + card.w / 2, card.y + 114);
    // 属性条
    const bars = statBars(def);
    bars.forEach((b, bi) => {
      const y = card.y + 150 + bi * 38;
      ctx.textAlign = 'left';
      ctx.font = '16px sans-serif';
      ctx.fillStyle = '#c9b48a';
      ctx.fillText(b.label, card.x + 28, y + 11);
      bar(ctx, card.x + 130, y, 170, b.v, def.id === 'kira' ? '#ff8a3d' : '#7fa8bc');
      ctx.textAlign = 'center';
    });
    // 招式简介
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#e8d8b0';
    const m = def.moves;
    ctx.fillText(`轻击 ${m.light.damage} 伤 · 重击 ${m.heavy.damage} 伤 · 绝招 ${m.special.damage} 伤`, card.x + card.w / 2, card.y + 300);
    ctx.fillText(`空中轻击 ${m.airLight.damage} 伤 · 血量 ${def.hp}`, card.x + card.w / 2, card.y + 330);
    // 选中角标（钉在卡顶上）
    chosenBy.forEach((p, k) => {
      const tagX = card.x + card.w / 2 + (k === 0 ? -44 : 44) - 18;
      ctx.fillStyle = p === 0 ? '#ffc93d' : '#9fd8e8';
      ctx.beginPath();
      ctx.roundRect(tagX, card.y - 30, 36, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#1d1420';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(p === 0 ? 'P1' : 'P2', tagX + 18, card.y - 14);
    });
    if (locked) {
      ctx.font = 'bold 20px sans-serif';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('已锁定 ✓', card.x + card.w / 2, card.y + 372);
    }
  }

  // 底部操作提示
  ctx.font = '19px sans-serif';
  ctx.fillStyle = '#e8d8b0';
  ctx.fillText('P1：A / D 选人 · F 确认　　P2：← / → 选人 · K 确认', 640, 620);
  ctx.fillStyle = '#c9b48a';
  ctx.font = '17px sans-serif';
  if (sel.p1Locked && sel.p2Locked) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('已选定，按 Enter 开打 · Esc 返回', 640, 664);
  } else {
    ctx.fillText('两人都要确认后按 Enter 开打 · Esc 返回标题', 640, 664);
  }
  ctx.restore();
}
