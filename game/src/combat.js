// combat.js — 对打判定：攻击距离、伤害、格挡减伤、能量、命中停顿与屏幕震动。
// 主循环每帧调 resolveCombat(attacker, defender, fx)：fx 是特效接口
// { sparks(x, y, color, n), floatText(x, y, text, color), hitstop(sec), shake(px) }。

import { HITSTOP_KO, SHAKE_HEAVY, SHAKE_SPECIAL, SHAKE_KO, ENERGY_MAX, SPECIAL_COST } from './config.js';

export class Wave {
  constructor(x, dir, def) {
    this.x = x;
    this.dir = dir;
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
// 垂直判定：攻击手部高度（肩高附近，约脚底上 90px）vs 受击躯干中心高度
// （约脚底上 95px），两者差 ≤90px 才算打到——跳起 116px 的对手，
// 地面平砍够不着；空中被击中时火花位置用 defender.y 算，跟着身体走。
export function resolveCombat(attacker, defender, fx) {
  if (!attacker.attackIsActive() || attacker.attackHasHit) return null;
  const move = attacker.def.moves[attacker.attackKind];
  const dist = Math.abs(defender.x - attacker.x);
  const reach = move.range + defender.halfW;
  const handY = attacker.y - 90;
  const torsoY = defender.y - 95;
  const verticalOk = Math.abs(handY - torsoY) <= 90;
  if (dist > reach || !facingOpponent(attacker, defender) || !verticalOk) return null;
  if (defender.state === 'ko') return null;

  attacker.attackHasHit = true;
  const blocked = defender.blocking && facingOpponent(defender, attacker) && defender.onGround;
  defender.takeHit(move, attacker.facing, blocked);
  attacker.energy = Math.min(ENERGY_MAX, attacker.energy + move.energy);

  const hx = defender.x - attacker.facing * defender.halfW * 0.4;
  const hy = defender.y - 95;
  if (blocked) {
    fx.sparks(hx, hy, '#7fd4ff', 10);
    fx.floatText(hx, hy - 30, '格挡', '#9fdcff');
    fx.hitstop(0.04);
  } else {
    const color = attacker.def.id === 'kira' ? '#ffb13d' : '#9fd8e8';
    fx.sparks(hx, hy, color, attacker.attackKind === 'light' ? 12 : 22);
    fx.floatText(hx, hy - 30, String(move.damage), '#ffffff');
    fx.hitstop(move.hitstop);
    if (attacker.attackKind === 'heavy') fx.shake(SHAKE_HEAVY);
    if (attacker.attackKind === 'special') fx.shake(SHAKE_SPECIAL);
    if (!defender.alive) { fx.hitstop(HITSTOP_KO); fx.shake(SHAKE_KO); }
  }
  return { kind: attacker.attackKind, blocked, damage: blocked ? Math.max(1, Math.round(move.damage * 0.15)) : move.damage };
}

// 奥林绝招打出的地面冲击波与对手的碰撞：跳起来躲得掉。
export function resolveWaves(waves, defender, fx) {
  for (const w of waves) {
    if (w.dead || w.hasHit) continue;
    const overlap = Math.abs(defender.x - w.x) < defender.halfW + 26;
    const lowEnough = defender.y > 600; // 站在地上才会被波及
    if (overlap && lowEnough && defender.state !== 'ko') {
      w.hasHit = true;
      w.dead = true;
      const blocked = defender.blocking && defender.facing !== w.dir && defender.onGround;
      const fake = { damage: w.damage, hitstun: w.hitstun, knockback: w.knockback, blockstun: 0.34 };
      defender.takeHit(fake, w.dir, blocked);
      if (blocked) {
        // 格挡反馈：蓝色小火花 + “格挡”飘字，轻停顿，不震屏
        fx.sparks(defender.x, 600, '#7fd4ff', 10);
        fx.floatText(defender.x, 520, '格挡', '#9fdcff');
        fx.hitstop(0.04);
      } else {
        // 命中反馈：橙红大火花 + 伤害数字 + 重停顿 + 震屏
        fx.sparks(defender.x, 600, '#ff8a3d', 24);
        fx.floatText(defender.x, 520, String(w.damage), '#ffffff');
        fx.hitstop(w.hitstop);
        fx.shake(SHAKE_SPECIAL);
      }
      if (!defender.alive) { fx.hitstop(HITSTOP_KO); fx.shake(SHAKE_KO); }
    }
  }
}

// 绝招能不能放：能量够一段（50）且在地面、未出招。
export function canUseSpecial(f) {
  return f.energy >= SPECIAL_COST && f.onGround && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko';
}

export function spendSpecial(f) {
  f.energy -= SPECIAL_COST;
}
