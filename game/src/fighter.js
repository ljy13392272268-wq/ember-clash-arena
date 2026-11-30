// fighter.js — 每名格斗家的状态机：走、跳、冲刺、攻击、格挡、受击、倒地、胜利。
// 状态只有这里改；判定与伤害在 combat.js，主循环只调 update / tryAttack。

import { GROUND_Y, ARENA_LEFT, ARENA_RIGHT, GRAVITY, ARMOR_HITSTUN_FACTOR } from './config.js';

export const FIGHTER_ACTIONS = ['idle', 'walk', 'dash', 'jump', 'attack', 'block', 'hit', 'ko', 'win'];

export class Fighter {
  constructor(def, index) {
    this.def = def;
    this.index = index;
    this.reset(0, 1);
    this.wins = 0;
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;
    this.energy = 0;
    this.state = 'idle';
    this.stateT = 0;
    this.attackKind = null;
    this.attackHasHit = false;
    this.attackHitBlocked = false; // 本次攻击是否被格挡（第 7 轮 P2-5：格挡后不取消）
    this.onGround = true;
    this.blocking = false;
    this.crouchBlock = false; // 是否蹲防（格挡 + 按住后退方向；第 10 轮扫腿只认蹲防）
    this.dashT = 0;
    this.dashDir = 0;
    this.flashT = 0;
    this.walkPhase = 0;
    this.waveSpawned = false; // 本次绝招是否已在判定点放出冲击波
    this.wave = null;         // 本次绝招放出的冲击波（用于防近身二段伤害）
    this.alt = false;         // v11：镜像对局时 P2 用压暗替身配色
  }

  get halfW() { return this.def.halfW; }
  get alive() { return this.hp > 0; }
  get action() { return this.state === 'attack' ? this.attackKind : this.state; }

  startAttack(kind) {
    this.state = 'attack';
    this.stateT = 0;
    this.attackKind = kind;
    this.attackHasHit = false;
    this.attackHitBlocked = false;
    this.waveSpawned = false;
    this.wave = null;
    if (!this.onGround) this.state = 'attack'; // 空中轻击共用 attack 状态
  }

  takeHit(move, attackerFacing, blocked) {
    if (this.state === 'ko') return;
    // 受击即不再格挡：清掉 stale 标志，免得硬直里下一击误判为格挡。
    this.blocking = false;
    this.crouchBlock = false;
    const armor = ARMOR_HITSTUN_FACTOR[this.def.id];
    if (blocked) {
      const chip = Math.max(1, Math.round(move.damage * 0.15));
      this.hp = Math.max(0, this.hp - chip);
      this.state = 'hit';
      this.stateT = 0;
      this.hitstun = move.blockstun;
      this.vx = attackerFacing * move.knockback * 0.25;
      this.flashT = 0.08;
      if (this.hp <= 0) this.fallDown();
      return;
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.energy = Math.min(100, this.energy + 5);
    this.state = 'hit';
    this.stateT = 0;
    this.hitstun = move.hitstun * armor;
    this.vx = attackerFacing * move.knockback;
    this.flashT = 0.12;
    if (this.hp <= 0) this.fallDown();
  }

  fallDown() {
    this.state = 'ko';
    this.stateT = 0;
    this.vx = 0;
    this.vy = 0;
  }

  winPose() {
    this.state = 'win';
    this.stateT = 0;
    this.vx = 0;
  }

  // 每帧更新：走跳冲刺的位移、攻击各阶段推进、受击硬直计时。
  // intent: { move: -1|0|1, jump: bool, block: bool, dashDir: -1|0|1 }
  // 返回发生的事件名（'jump' | 'dash' | null），供主循环播音效。
  update(dt, intent, canAct) {
    this.stateT += dt;
    if (this.flashT > 0) this.flashT -= dt;
    const move = this.def.moves[this.attackKind] || null;

    if (this.state === 'ko' || this.state === 'win') {
      this.vx *= Math.max(0, 1 - dt * 6);
      this.x += this.vx * dt;
      this._clampArena();
      return null;
    }

    if (this.state === 'hit') {
      this.x += this.vx * dt;
      this.vx *= Math.max(0, 1 - dt * 8);
      if (this.stateT >= (this.hitstun || 0.3) && this.alive) {
        this.state = 'idle';
        this.stateT = 0;
      }
      this._clampArena();
      return null;
    }

    if (this.state === 'attack' && move) {
      const total = move.startup + move.active + move.recovery;
      if (this.stateT >= total) {
        this.state = this.onGround ? 'idle' : 'jump';
        this.stateT = 0;
        this.attackKind = null;
      }
    }

    if (!canAct) return null;

    // 格挡：按住且在地面、未出招时才成立
    this.blocking = Boolean(intent.block && this.onGround && this.state !== 'attack');
    // 蹲防 = 格挡 + 按住后退方向（与朝向相反的移动键）；扫腿只认蹲防。
    this.crouchBlock = Boolean(this.blocking && intent.move === -this.facing);
    if (this.blocking) {
      this.state = 'block';
      this.vx = 0;
      return null;
    }
    if (this.state === 'block') { this.state = 'idle'; this.stateT = 0; }

    // 冲刺
    if (intent.dashDir && this.state !== 'attack' && this.onGround) {
      this.state = 'dash';
      this.stateT = 0;
      this.dashT = 0.18;
      this.dashDir = intent.dashDir;
      return 'dash';
    }
    if (this.state === 'dash') {
      this.dashT -= dt;
      this.x += this.dashDir * this.def.dashSpeed * dt;
      if (this.dashT <= 0) { this.state = 'idle'; this.stateT = 0; }
      this._clampArena();
      return null;
    }

    if (this.state === 'attack') {
      // 绮罗绝招向前突进
      if (this.attackKind === 'special' && this.def.id === 'kira' && move) {
        const t = this.stateT;
        if (t > move.startup && t < move.startup + move.active + 0.1) {
          this.x += this.facing * move.lunge * dt;
        }
      }
      // 空中出招也要下落
      if (!this.onGround) {
        this.vy += GRAVITY * dt;
        this.y += this.vy * dt;
        if (this.y >= GROUND_Y) {
          this.y = GROUND_Y;
          this.vy = 0;
          this.onGround = true;
          // 空中轻击落地不取消：贴地继续打完（接近落地按 F 也能打中）；
          // 收招结束由顶部的 total 判定切回 idle。其它空中出招落地取消。
          if (this.attackKind !== 'airLight') {
            this.state = 'idle'; this.stateT = 0; this.attackKind = null;
          }
        }
      }
      this._clampArena();
      return null;
    }

    // 行走
    if (intent.move !== 0 && this.onGround) {
      this.state = 'walk';
      this.walkPhase += dt * 11;
      this.x += intent.move * this.def.walkSpeed * dt;
    } else if (this.onGround && this.state !== 'jump') {
      this.state = 'idle';
    }

    // 跳跃
    if (intent.jump && this.onGround) {
      this.vy = -this.def.jumpVel;
      this.onGround = false;
      this.state = 'jump';
      this.stateT = 0;
      return 'jump';
    }

    // 空中物理
    if (!this.onGround) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (intent.move !== 0) this.x += intent.move * this.def.walkSpeed * 0.55 * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') { this.state = 'idle'; this.stateT = 0; }
        if (this.state === 'attack' && this.attackKind === 'airLight') {
          this.state = 'idle'; this.stateT = 0; this.attackKind = null;
        }
      }
    }
    this._clampArena();
    return null;
  }

  _clampArena() {
    this.x = Math.max(ARENA_LEFT + this.halfW, Math.min(ARENA_RIGHT - this.halfW, this.x));
  }

  // 当前攻击是否处于命中判定窗口
  attackIsActive() {
    if (this.state !== 'attack' || !this.attackKind) return false;
    const move = this.def.moves[this.attackKind];
    return this.stateT >= move.startup && this.stateT < move.startup + move.active;
  }
}
