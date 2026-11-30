// cpu.js — VS CPU：电脑操控 P2（奥林）的决策器。
// 约 10Hz 决策 + 反应延迟：远处靠近、近身出招（轻/重/扫腿轮换）、偶尔格挡、
// 偶尔跳、血少后撤、能量满放绝招；打完一招留 0.3s 空档、加随机性，保证
// 打得赢但不无敌；超过 1s 没动作强制靠近，防站桩。
// 只写同一套输入（input.buffers / dashQueued）与意图对象，不走后门：
// 电脑的意图经 fighterIntent / tryBufferedAttacks，和真人按键同一条管线。
import { canUseSpecial } from './combat.js';

const THINK_MS = 100; // 决策间隔（约 10Hz）

export class CPUController {
  constructor() {
    this.reset();
  }

  reset() {
    this.nextThink = 0; // 下次决策的 game.time
    this.hold = { move: 0, jumpHeld: false, block: false, dashDir: 0 };
    this.holdUntil = 0; // 当前意图保持到 game.time
    this.attackCooldownUntil = 0; // 打完一招后的空档
    this.lastActionT = 0; // 上次移动/出招/格挡/跳的时间（防站桩）
    this.lastX = null;
  }

  // 每帧由 main.js 的 fighterIntent 调用（仅 cpuMode 且 p===1 时）。
  // 返回 { move, jumpHeld, block, dashDir }；出招通过 input.buffers[1] 注入。
  think(game, me, foe, now, input) {
    // 不能行动时不决策，意图归零（受击/KO/出招中由状态机自己处理）。
    if (me.state === 'hit' || me.state === 'ko' || me.state === 'win' || me.state === 'attack') {
      return { move: 0, jumpHeld: false, block: false, dashDir: 0 };
    }
    const gap = foe.x - me.x;
    const dist = Math.abs(gap);
    const toward = gap > 0 ? 1 : -1; // 朝对手的方向（屏幕坐标）

    // 防站桩：超过 1s 没动作，强制向对手靠近。
    if (now - this.lastActionT > 1.0) {
      this.hold = { move: toward, jumpHeld: false, block: false, dashDir: 0 };
      this.holdUntil = now + 0.25;
      this.lastActionT = now;
      return this.hold;
    }

    if (now < this.nextThink) return this.hold;
    this.nextThink = now + THINK_MS / 1000;

    const foeAttacking = foe.state === 'attack' && dist < 200;
    let intent = { move: 0, jumpHeld: false, block: false, dashDir: 0 };
    let holdSecs = 0.1;

    if (foeAttacking) {
      // 对手出招且够得着：45% 格挡一会儿，10% 向后跳，剩下硬吃或抢招。
      const r = Math.random();
      if (r < 0.45) {
        intent.block = true;
        holdSecs = 0.25;
      } else if (r < 0.55) {
        intent.jumpHeld = true;
        intent.move = -toward;
        holdSecs = 0.15;
      }
    } else if (me.energy >= 50 && dist < 220 && Math.random() < 0.5 && canUseSpecial(me)) {
      // 能量满一段且距离够：放绝招。
      input.buffers[1] = 'special';
      this.attackCooldownUntil = now + 0.3;
      this.lastActionT = now;
      holdSecs = 0.1;
    } else if (dist > 230) {
      // 远处：靠近，偶尔冲刺或跳跃接近。
      intent.move = toward;
      const r = Math.random();
      if (r < 0.15) intent.dashDir = toward;
      else if (r < 0.23) intent.jumpHeld = true;
      holdSecs = 0.25;
      this.lastActionT = now;
    } else if (dist <= 135) {
      // 近身：出招（轻 55% / 重 20% / 扫腿 25%），打完留 0.3s 空档。
      if (now >= this.attackCooldownUntil) {
        const r = Math.random();
        input.buffers[1] = r < 0.55 ? 'light' : r < 0.75 ? 'heavy' : 'sweep';
        this.attackCooldownUntil = now + 0.3;
        this.lastActionT = now;
      } else if (Math.random() < 0.3) {
        // 空档期：小幅走位，不站桩。
        intent.move = Math.random() < 0.5 ? toward : -toward;
        this.lastActionT = now;
      }
      holdSecs = 0.1;
    } else {
      // 中距离：走近，偶尔格挡一下。
      intent.move = toward;
      if (Math.random() < 0.06) {
        intent.block = true;
        holdSecs = 0.2;
        this.lastActionT = now;
      } else {
        holdSecs = 0.2;
        this.lastActionT = now;
      }
    }

    // 血少且被贴身：50% 概率后撤拉开。
    if (me.hp <= 35 && dist < 160 && Math.random() < 0.5) {
      intent.move = -toward;
      intent.block = false;
      holdSecs = 0.25;
      this.lastActionT = now;
    }

    this.hold = intent;
    this.holdUntil = now + holdSecs;
    return intent;
  }
}
