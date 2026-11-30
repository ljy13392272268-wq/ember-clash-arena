// combat.js — 对打判定：攻击距离、伤害、格挡减伤、能量、命中停顿与屏幕震动。
// 主循环每帧调 resolveCombat(attacker, defender, fx)：fx 是特效接口
// { sparks(x, y, color, n), floatText(x, y, text, color), hitstop(sec), shake(px) }。

import { HITSTOP_KO, SHAKE_HEAVY, SHAKE_SPECIAL, SHAKE_KO, ENERGY_MAX, SPECIAL_COST, ARENA_LEFT, ARENA_RIGHT, COMBO_DAMAGE_DECAY, COMBO_DAMAGE_MIN, WALL_RECOIL_PX, THROW_RANGE } from './config.js';

export class Wave {
  constructor(x, dir, def, owner = null) {
    this.x = x;
    this.dir = dir;
    this.owner = owner; // 谁放的波：resolveWaves 跳过 owner，不再靠“先 update 再判”
                        // 的 2.3px 余量防自伤
    this.speed = def.moves.special.waveSpeed;
    this.rangeLeft = def.moves.special.waveRange;
    this.damage = def.moves.special.damage;
    this.hitstun = def.moves.special.hitstun;
    this.knockback = def.moves.special.knockback;
    this.hitstop = def.moves.special.hitstop;
    this.hasHit = false;
    this.y = 640; // 贴地冲击波，跳起来能躲
    this.dead = false;
  }

  update(dt) {
    this.x += this.dir * this.speed * dt;
    this.rangeLeft -= this.speed * dt;
    if (this.rangeLeft <= 0 || this.x < 60 || this.x > 1220) this.dead = true;
  }
}

export function facingOpponent(a, b) {
  return (b.x - a.x) * a.facing > 0;
}

// 一次攻击命中：格挡只受 15% 擦伤且不防背后；否则全额伤害 + 击退 + 能量。
// 垂直判定：地面攻击用手部高度（肩高附近，约脚底上 90px）vs 受击躯干中心高度
// （约脚底上 95px），两者差 ≤90px 才算打到——跳起 116px 的对手，
// 地面平砍够不着；空中轻击单独判，脚底或手部任一对上躯干中心就算打到，
// 跳跃顶点也能打中站地对手，落地后继续的招贴地打完；空中被击中时火花位置用 defender.y 算，跟着身体走。
// 第 10 轮反馈标签：now 是主循环的 game.time；defender.blockPressT（格挡键按下时刻）
// 与 defender.lastWhiffT（上一招打空时刻）由主循环每帧写到受击方身上。
export function resolveCombat(attacker, defender, fx, combo = null, now = 0) {
  if (!attacker.attackIsActive() || attacker.attackHasHit) return null;
  if (attacker.attackKind === 'throw') return null; // v12：投技走 resolveThrow，不走普通判定（无视格挡）
  const move = attacker.def.moves[attacker.attackKind];
  const dist = Math.abs(defender.x - attacker.x);
  const reach = move.range + defender.halfW;
  // 垂直判定：地面攻击用手部高度（脚底上 90px）vs 受击躯干中心（脚底上 95px），
  // 两者差 ≤90px 才算打到——跳起 116px 的对手，地面平砍够不着。
  // 空中轻击单独判：脚底高度或手部高度，任一对上躯干中心就算打到——
  // 跳跃顶点用脚底（离地 177px 也能打中站地对手），落地后继续的招用手部
  // （贴地打完，接近落地按 F 也能打中）；地面轻击的判定不动。
  const torsoY = defender.y - 95;
  const verticalOk = attacker.attackKind === 'airLight'
    ? Math.abs(attacker.y - torsoY) <= 90 || Math.abs(attacker.y - 90 - torsoY) <= 90
    : Math.abs(attacker.y - 90 - torsoY) <= 90;
  if (dist > reach || !facingOpponent(attacker, defender) || !verticalOk) return null;
  if (defender.state === 'ko') return null;

  // 连段是否续上（第 7 轮 P2-2）：只看受击方是否还在硬直里，不只看 0.8s 窗口。
  // 必须在 takeHit 之前取：takeHit 会把状态重置为 hit、stateT 清零。
  const inHitstun = defender.state === 'hit' && defender.stateT < (defender.hitstun || 0.3);
  // 反击判定（第 10 轮反馈标签）：受击方正在出招前摇（stateT < startup）时被命中。
  // 必须在 takeHit 之前取（takeHit 会把状态重置为 hit、stateT 清零）。
  const defMove = defender.state === 'attack' && defender.attackKind ? defender.def.moves[defender.attackKind] : null;
  const isCounter = !!defMove && defender.stateT < defMove.startup;
  // 打空惩罚（第 10 轮反馈标签）：受击方上一招打空（自然结束未命中）后 0.5s 内被命中。
  const isWhiffPunish = (now - (defender.lastWhiffT ?? -Infinity)) <= 0.5;
  // 连段伤害递减（第 7 轮 P0-1）：同一 combo 的第 n 段 ×0.9^(n-1)，最低 40%。
  // combo 是主循环传进来的命中前状态；续不上的命中按第 1 段算（×1），
  // 与 registerHit 的续连判定是同一条件，不会出现“断连了还吃折扣”。
  let damageScale = 1;
  if (combo && combo.t > 0 && combo.by === attacker.index && combo.count > 0 && inHitstun) {
    damageScale = Math.max(COMBO_DAMAGE_MIN, Math.pow(COMBO_DAMAGE_DECAY, combo.count));
  }
  const dmg = damageScale === 1 ? move.damage : Math.max(1, Math.round(move.damage * damageScale));
  const hitMove = damageScale === 1 ? move : { ...move, damage: dmg };
  // v10 扫腿：只认蹲防才算格挡（擦伤），站防直接吃满伤害。
  const isSweep = attacker.attackKind === 'sweep';
  const blocked = isSweep
    ? (defender.crouchBlock && facingOpponent(defender, attacker) && defender.onGround)
    : (defender.blocking && facingOpponent(defender, attacker) && defender.onGround);
  // attackHasHit 是“同一招只命中一次”的防重入 guard，必须置 true；
  // 轻击取消窗口另用 attackHitBlocked 判断（第 7 轮 P2-5：格挡后不取消）。
  attacker.attackHasHit = true;
  attacker.attackHitBlocked = blocked;
  defender.takeHit(hitMove, attacker.facing, blocked);
  // 墙角后坐（第 7 轮 P0-1）：受击方已被墙钳住时，剩余击退转给攻击者，
  // 每段向后 14px；墙角 4–5 段后间距超过轻击射程，自然断连。
  // 开阔地不受影响（受击方不在墙边）；格挡命中也一样后坐，给墙角防守方留出路。
  if ((attacker.facing > 0 && defender.x >= ARENA_RIGHT - defender.halfW - 0.5) ||
      (attacker.facing < 0 && defender.x <= ARENA_LEFT + defender.halfW + 0.5)) {
    attacker.x = Math.max(ARENA_LEFT + attacker.halfW,
      Math.min(ARENA_RIGHT - attacker.halfW, attacker.x - attacker.facing * WALL_RECOIL_PX));
  }
  attacker.energy = Math.min(ENERGY_MAX, attacker.energy + move.energy);

  const hx = defender.x - attacker.facing * defender.halfW * 0.4;
  // 命中反馈落点：空中轻击的接触点在武器尖端（攻击者脚底高度）与对手
  // 身体边缘的交点，不再落躯干中心——顶点命中时脚底在对手头顶之上，
  // 火花若还落胸口会和剑身差 140px。夹到对手身体范围内（头顶到脚底）。
  let hy = defender.y - 95;
  if (attacker.attackKind === 'airLight') {
    // 第 5 轮 P2-1：落地帧命中时火花上限 defender.y - 10 会把火花夹到 630，
    // 比剑尖 645 低 15px。放宽到 defender.y + 4，落地帧火花落到脚底高度。
    hy = Math.max(defender.y - 150, Math.min(attacker.y, defender.y + 4));
  }
  // 帧优势（第 10 轮反馈标签）：受击方硬直 − 攻击者剩余收招，换算成帧（60fps）。
  // takeHit 已把 defender.hitstun 置为本次硬直（格挡时为 blockstun）。
  const moveTotal = move.startup + move.active + move.recovery;
  const advFrames = Math.round((defender.hitstun - (moveTotal - attacker.stateT)) * 60);
  // 完美格挡（第 10 轮）：格挡键按下 6 帧（0.1s）内挡住攻击 → 能量 +10；
  // 扫腿只能蹲防，完美格挡对扫腿无效。
  const perfect = blocked && !isSweep && (now - (defender.blockPressT ?? -Infinity)) <= 0.1;
  if (perfect) {
    defender.energy = Math.min(ENERGY_MAX, defender.energy + 10);
    fx.floatBig(hx, hy - 110, 'PERFECT BLOCK!', '#7fd4ff');
  }
  if (blocked) {
    fx.sparks(hx, hy, '#7fd4ff', 10);
    fx.floatText(hx, hy - 30, '格挡', '#9fdcff');
    fx.hitstop(0.04);
  } else {
    const color = attacker.def.id === 'kira' ? '#ffb13d' : '#9fd8e8';
    fx.sparks(hx, hy, color, attacker.attackKind === 'light' ? 12 : 22);
    fx.floatText(hx, hy - 30, String(dmg), '#ffffff');
    fx.hitstop(move.hitstop);
    if (attacker.attackKind === 'heavy') fx.shake(SHAKE_HEAVY);
    if (attacker.attackKind === 'special') fx.shake(SHAKE_SPECIAL);
    if (!defender.alive) { fx.hitstop(HITSTOP_KO); fx.shake(SHAKE_KO); }
  }
  return { kind: attacker.attackKind, blocked, damage: blocked ? Math.max(1, Math.round(dmg * 0.15)) : dmg, inHitstun, isCounter, isWhiffPunish, advFrames, hx, hy, perfect };
}
// 投技（v12）：近身抓取，无视一切格挡（站防与蹲防都破）；跳跃可躲；
// 打空不命中、不消耗，收招 0.34s 可被罚；命中 10 伤 + 击飞（硬直 0.60s + 强击退）。
// 与 resolveCombat 分开：投技没有 blocked 分支，格挡态的受击方也吃满伤害。
// 合并版：返回值补齐 isCounter / isWhiffPunish / advFrames / hx / hy / perfect，
// 与 resolveCombat 同口径，供主循环的 handleHit（统计 + 反馈大字 + 帧优势小字）用。
export function resolveThrow(attacker, defender, fx, combo = null) {
  if (attacker.attackKind !== 'throw') return null;
  if (!attacker.attackIsActive() || attacker.attackHasHit) return null;
  const move = attacker.def.moves.throw;
  const dist = Math.abs(defender.x - attacker.x);
  if (dist > THROW_RANGE || !facingOpponent(attacker, defender)) return null;
  if (defender.state === 'ko') return null;
  if (!defender.onGround) return null; // 跳跃可躲
  const inHitstun = defender.state === 'hit' && defender.stateT < (defender.hitstun || 0.3);
  let damageScale = 1;
  if (combo && combo.t > 0 && combo.by === attacker.index && combo.count > 0 && inHitstun) {
    damageScale = Math.max(COMBO_DAMAGE_MIN, Math.pow(COMBO_DAMAGE_DECAY, combo.count));
  }
  const dmg = damageScale === 1 ? move.damage : Math.max(1, Math.round(move.damage * damageScale));
  const hitMove = damageScale === 1 ? move : { ...move, damage: dmg };
  attacker.attackHasHit = true;
  attacker.attackHitBlocked = false;
  defender.takeHit(hitMove, attacker.facing, false); // 投技无视一切格挡
  attacker.energy = Math.min(ENERGY_MAX, attacker.energy + move.energy);
  const hx = defender.x - attacker.facing * defender.halfW * 0.4;
  const hy = defender.y - 95;
  // 帧优势（与 resolveCombat 同口径）：受击方硬直 − 攻击者剩余收招，换算成帧。
  const moveTotal = move.startup + move.active + move.recovery;
  const advFrames = Math.round((defender.hitstun - (moveTotal - attacker.stateT)) * 60);
  fx.sparks(hx, hy, '#ff5a3d', 26);
  fx.floatText(hx, hy - 30, '投技！', '#ffb13d');
  fx.floatText(hx, hy - 62, String(dmg), '#ffffff');
  fx.hitstop(move.hitstop);
  fx.shake(SHAKE_HEAVY);
  if (!defender.alive) { fx.hitstop(HITSTOP_KO); fx.shake(SHAKE_KO); }
  return { kind: 'throw', blocked: false, damage: dmg, inHitstun, isCounter: false, isWhiffPunish: false, advFrames, hx, hy, perfect: false };
}


// 奥林绝招打出的地面冲击波与对手的碰撞：跳起来躲得掉。
// 返回本次命中的记录 [{ owner, defender, blocked, inHitstun }]（主循环用来计连击），无命中返回 []。
// combo 是主循环传进来的命中前状态：波的伤害也按同一规则递减；
// 波不触发墙角后坐（第 7 轮 P0-1 只针对近身轻击链；放波的人离墙很远）。
export function resolveWaves(waves, defender, fx, combo = null) {
  const hits = [];
  for (const w of waves) {
    if (w.dead || w.hasHit) continue;
    if (w.owner === defender) continue; // 自己的波不伤自己
    const overlap = Math.abs(defender.x - w.x) < defender.halfW + 26;
    const lowEnough = defender.y > 600; // 站在地上才会被波及
    if (overlap && lowEnough && defender.state !== 'ko') {
      w.hasHit = true;
      w.dead = true;
      const blocked = defender.blocking && defender.facing !== w.dir && defender.onGround;
      const inHitstun = defender.state === 'hit' && defender.stateT < (defender.hitstun || 0.3);
      let damageScale = 1;
      if (combo && combo.t > 0 && combo.by === w.owner.index && combo.count > 0 && inHitstun) {
        damageScale = Math.max(COMBO_DAMAGE_MIN, Math.pow(COMBO_DAMAGE_DECAY, combo.count));
      }
      const dmg = damageScale === 1 ? w.damage : Math.max(1, Math.round(w.damage * damageScale));
      const fake = { damage: dmg, hitstun: w.hitstun, knockback: w.knockback, blockstun: 0.34 };
      defender.takeHit(fake, w.dir, blocked);
      if (blocked) {
        // 格挡反馈：蓝色小火花 + “格挡”飘字，轻停顿，不震屏
        fx.sparks(defender.x, 600, '#7fd4ff', 10);
        fx.floatText(defender.x, 520, '格挡', '#9fdcff');
        fx.hitstop(0.04);
      } else {
        // 命中反馈：橙红大火花 + 伤害数字 + 重停顿 + 震屏
        fx.sparks(defender.x, 600, '#ff8a3d', 24);
        fx.floatText(defender.x, 520, String(dmg), '#ffffff');
        fx.hitstop(w.hitstop);
        fx.shake(SHAKE_SPECIAL);
      }
      if (!defender.alive) { fx.hitstop(HITSTOP_KO); fx.shake(SHAKE_KO); }
      hits.push({ owner: w.owner, defender, blocked, inHitstun, damage: blocked ? Math.max(1, Math.round(dmg * 0.15)) : dmg, kind: 'special' });
    }
  }
  return hits;
}

// 绝招能不能放：能量够一段（50）且在地面、未出招。
export function canUseSpecial(f) {
  return f.energy >= SPECIAL_COST && f.onGround && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko';
}

export function spendSpecial(f) {
  f.energy -= SPECIAL_COST;
}
