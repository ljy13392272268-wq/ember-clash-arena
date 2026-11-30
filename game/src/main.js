// main.js — 主循环与回合流程：标题 → 回合牌 → 对战 → 回合结束 → 整场胜者。
// 计时、胜负判定、命中停顿、屏幕震动都在这里；调试手柄也挂在这里。

import {
  CANVAS_W, CANVAS_H, GROUND_Y, GRAVITY, ROUND_TIME, ROUNDS_TO_WIN,
  INTRO_TIME, ROUND_END_TIME, START_BUTTON, REMATCH_BUTTON, TITLE_BUTTON,
  KIRA, OLIN, CAM_MARGIN,
} from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { Fighter } from './fighter.js';
import { resolveCombat, resolveWaves, canUseSpecial, spendSpecial, Wave } from './combat.js';
import { Embers, drawStage } from './stage.js';
import {
  Particles, FloatTexts, drawFighter, drawWaves, drawHUD, drawCenterBanner,
  drawTitle, drawMatchEnd, drawCombo,
} from './render.js';
import { shotParam, stageShot, markReady } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  scene: 'title', // title | intro | fight | roundEnd | matchEnd
  a: new Fighter(KIRA, 0),
  b: new Fighter(OLIN, 1),
  round: 1,
  secondsLeft: ROUND_TIME,
  hitstopT: 0,
  shakeMag: 0,
  shakeT: 0,
  waves: [],
  particles: new Particles(),
  floats: new FloatTexts(),
  embers: new Embers(),
  input: new Input(),
  sound: new SoundBank(),
  frozen: false,
  paused: false,
  matchWinner: null,
  roundWinner: null,
  roundEndReason: '',
  introT: 0,
  roundEndT: 0,
  time: 0,
  prevJump: [false, false],
  // 连击：受击方硬直未消时同一攻击者再次命中则 +1；格挡/超时/受击方已恢复则清零。
  // victim 是受击者（大字跟它走）；maxCombo 是本场双方各自的最高连击。
  // 同一 combo 内伤害递减（第 7 轮 P0-1：第 n 段 ×0.9^(n-1)，最低 40%）。
  combo: { count: 0, t: 0, by: -1, victim: null },
  maxCombo: [0, 0],
  // 相机：纯渲染层缩放参数（世界坐标不动），调试手柄只读暴露，供核验脚本换算。
  camera: { s: 1, left: 0, top: 0 },
};

// 特效接口：combat.js 只通过它触发画面反馈。
const fx = {
  sparks: (x, y, color, n) => game.particles.sparks(x, y, color, n),
  floatText: (x, y, text, color) => game.floats.add(x, y, text, color),
  hitstop: (sec) => { game.hitstopT = Math.max(game.hitstopT, sec); },
  shake: (px) => { game.shakeMag = Math.max(game.shakeMag, px); game.shakeT = 0.35; },
};
game.fx = fx; // 摆拍（shots.js）也要用同一套特效接口

// 只读调试手柄：window.__emberClash，属性每次读取都是最新值。
const debugHandle = {};
Object.defineProperties(debugHandle, {
  scene: { get: () => game.scene },
  hp1: { get: () => game.a.hp },
  hp2: { get: () => game.b.hp },
  energy1: { get: () => Math.round(game.a.energy) },
  energy2: { get: () => Math.round(game.b.energy) },
  x1: { get: () => Math.round(game.a.x) },
  x2: { get: () => Math.round(game.b.x) },
  y1: { get: () => Math.round(game.a.y) },
  y2: { get: () => Math.round(game.b.y) },
  action1: { get: () => game.a.action },
  action2: { get: () => game.b.action },
  round: { get: () => game.round },
  wins1: { get: () => game.a.wins },
  wins2: { get: () => game.b.wins },
  secondsLeft: { get: () => Math.ceil(game.secondsLeft) },
  ready: { get: () => document.documentElement.getAttribute('data-ready') === 'ready' },
  frozen: { get: () => game.frozen },
  paused: { get: () => game.paused },
  // 冲击波现状（调试/验证用）：位置、方向、是否已命中
  waves: { get: () => game.waves.map((w) => ({ x: Math.round(w.x), dir: w.dir, dead: w.dead, hasHit: w.hasHit })) },
  // 连击计数（调试/验证用）：当前连击数、归属玩家、双方本场最高连击
  combo: { get: () => game.combo.count },
  comboBy: { get: () => game.combo.by },
  maxCombo1: { get: () => game.maxCombo[0] },
  maxCombo2: { get: () => game.maxCombo[1] },
  // 相机（调试/验证用）：世界坐标 → 屏幕坐标 sx=(wx-left)*s，sy=(wy-top)*s
  camera: { get: () => ({ s: game.camera.s, left: Math.round(game.camera.left), top: Math.round(game.camera.top) }) },
  // 静音状态：M 键切换；masterGain 为 0 即真静音
  muted: { get: () => game.sound.muted },
  masterGain: { get: () => (game.sound.master ? game.sound.master.gain.value : null) },
});
debugHandle.snapshot = () => ({
  scene: debugHandle.scene, hp1: debugHandle.hp1, hp2: debugHandle.hp2,
  energy1: debugHandle.energy1, energy2: debugHandle.energy2,
  x1: debugHandle.x1, x2: debugHandle.x2, y1: debugHandle.y1, y2: debugHandle.y2,
  action1: debugHandle.action1, action2: debugHandle.action2,
  round: debugHandle.round, wins1: debugHandle.wins1, wins2: debugHandle.wins2,
  secondsLeft: debugHandle.secondsLeft,
  combo: debugHandle.combo, comboBy: debugHandle.comboBy,
  maxCombo1: debugHandle.maxCombo1, maxCombo2: debugHandle.maxCombo2,
  camera: debugHandle.camera,
});
Object.freeze(debugHandle);
window.__emberClash = debugHandle;

function startMatch() {
  game.paused = false; // 暂停中按 R 重开也要清暂停（toTitle 已清，只有这条路径漏）
  game.a.wins = 0;
  game.b.wins = 0;
  game.round = 1;
  game.matchWinner = null;
  game.maxCombo = [0, 0];
  resetCombo();
  startRound();
}

function startRound() {
  game.a.reset(400, 1);
  game.b.reset(880, -1);
  game.waves = [];
  game.particles = new Particles();
  game.floats = new FloatTexts();
  game.secondsLeft = ROUND_TIME;
  game.hitstopT = 0;
  game.shakeMag = 0;
  game.scene = 'intro';
  game.introT = 0;
  game.input.clearBuffers();
  resetCombo();
}

// 连击：同一攻击者在受击方硬直未消时再次命中则 +1，否则从 1 重新计；
// 受击者是大字跟随的目标；双方本场最高连击同步更新。
// 第 7 轮 P2-2：只按 0.8s 计时不看硬直，会把已恢复后的重击也算连段——
// 所以续连多一个条件 inHitstun（命中前受击方仍在硬直里，由 combat.js 在
// takeHit 之前取）。0.8s 仍是上限（所有硬直都 <0.8s，实际不绑定）。
function registerHit(attackerIdx, defender, inHitstun = true) {
  const c = game.combo;
  if (c.t > 0 && c.by === attackerIdx && c.count > 0 && inHitstun) c.count += 1;
  else { c.count = 1; c.by = attackerIdx; }
  c.victim = defender;
  c.t = 0.8;
  if (c.count > game.maxCombo[attackerIdx]) game.maxCombo[attackerIdx] = c.count;
}

function resetCombo() {
  game.combo.count = 0;
  game.combo.t = 0;
  game.combo.by = -1;
  game.combo.victim = null;
}

function beginFight() {
  game.scene = 'fight';
  game.sound.playRoundBell();
}

function endRound(winner, reason) {
  game.roundWinner = winner;
  game.roundEndReason = reason;
  game.scene = 'roundEnd';
  game.roundEndT = 0;
  resetCombo(); // 第 7 轮 P2-1：KO/时间到结算不再留连击大字（roundEnd 不跑
  // updateFight，combo.t 冻结，大字会一直画在 K.O./胜者画面旁）；最高连击
  // 在 maxCombo 里另存，不受影响。
  // 第 4 轮 P1-1 / P2-2：结算不再 1 帧瞬移落地。滞空者给一个向下的初速，
  // 在 roundEnd 里受重力自然下落、落地再 snap（见 update 的 roundEnd 分支）。
  // 这样 KO 胜者不会悬空打完 K.O. 和胜利画面，时间到也不会“啪”一下跳变；
  // 2.6 秒的结算时长足够任何滞空者落地（最慢约 0.3 秒）。
  for (const f of [game.a, game.b]) {
    if (f.y < GROUND_Y) f.vy = Math.max(f.vy, 600);
  }
  if (winner) {
    winner.wins += 1;
    winner.winPose();
    const loser = winner === game.a ? game.b : game.a;
    // KO 才让败者倒地；时间到败者只是站着喘息（不 fallDown），否则满血
    // 被判负还要躺下，画面很刺眼。
    if (reason === 'ko' && loser.state !== 'ko') loser.fallDown();
    else if (reason === 'time') { loser.state = 'idle'; loser.stateT = 0; loser.vx = 0; }
    if (winner.wins >= ROUNDS_TO_WIN) game.sound.playWin();
  } else {
    // 平局：双方站着重打本回合（滞空者同样在 roundEnd 里下落着陆）
    game.a.state = 'idle'; game.b.state = 'idle';
  }
}

function endMatch() {
  game.scene = 'matchEnd';
  game.matchWinner = game.a.wins > game.b.wins ? game.a : game.b;
}

function toTitle() {
  game.scene = 'title';
  game.a.reset(270, 1);
  game.b.reset(1010, -1);
  game.a.state = 'idle'; game.b.state = 'idle';
  game.paused = false;
}

// 全局键：回车开始、P 暂停、R 重开、Q 回标题、M 静音。
game.input.onKeyDown = (code) => {
  game.sound.ensure();
  if (code === 'KeyM') {
    const muted = game.sound.toggleMute();
    game.floats.add(640, 130, muted ? '静音 MUTE ON' : '声音 MUTE OFF', '#ffd76a');
    return;
  }
  if (code === 'Enter') {
    if (game.scene === 'title') startMatch();
    else if (game.scene === 'matchEnd') startMatch();
    return;
  }
  if (code === 'KeyQ') {
    if (game.scene !== 'title') toTitle();
    return;
  }
  if (code === 'KeyR') {
    if (game.scene === 'fight' || game.scene === 'roundEnd' || game.scene === 'matchEnd' || game.scene === 'intro') startMatch();
    return;
  }
  if (code === 'KeyP') {
    if (game.scene === 'fight' || game.scene === 'intro') game.paused = !game.paused;
  }
};

function inRect(p, r) {
  return p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

function handleClicks() {
  const click = game.input.takeClick();
  if (!click) return;
  game.sound.ensure();
  if (game.scene === 'title' && inRect(click, START_BUTTON)) startMatch();
  else if (game.scene === 'matchEnd') {
    if (inRect(click, REMATCH_BUTTON)) startMatch();
    else if (inRect(click, TITLE_BUTTON)) toTitle();
  }
}

function fighterIntent(p, f) {
  const input = game.input;
  const move = (input.held(p, 'right') ? 1 : 0) - (input.held(p, 'left') ? 1 : 0);
  const jumpHeld = input.held(p, 'jump');
  const jump = jumpHeld && !game.prevJump[p];
  game.prevJump[p] = jumpHeld;
  const dash = input.takeDash(p);
  return {
    move,
    jump,
    block: input.held(p, 'block'),
    dashDir: dash === 'left' ? -1 : dash === 'right' ? 1 : 0,
  };
}

function tryBufferedAttacks() {
  for (let p = 0; p < 2; p++) {
    const f = p === 0 ? game.a : game.b;
    if (f.state === 'ko' || f.state === 'win' || f.state === 'hit') continue;
    // 轻击取消（连段窗口）：轻击命中后进入收招，锁存的轻击可直接接续，
    // 不必等整招 0.31s 打完。只认轻击、只认未格挡的命中后（attackHasHit 且
    // !attackHitBlocked；第 7 轮 P2-5：格挡后不取消），
    // 非轻击的锁存不消耗，留到收招结束按原规则执行。
    if (f.state === 'attack' && f.attackKind === 'light' && f.attackHasHit && !f.attackHitBlocked && f.onGround) {
      const mv = f.def.moves.light;
      if (f.stateT >= mv.startup + mv.active && game.input.peekBufferedMove(p) === 'light') {
        game.input.takeBufferedMove(p);
        f.startAttack('light');
      }
      continue;
    }
    if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'jump' && f.state !== 'dash' && f.state !== 'block') continue;
    const kind = game.input.takeBufferedMove(p);
    if (!kind) continue;
    if (kind === 'special') {
      if (!canUseSpecial(f)) continue;
      spendSpecial(f);
      f.startAttack('special');
      game.sound.playSpecial();
      // 冲击波不在按键这帧生成，改在出招判定点（见 updateFight）
      continue;
    }
    if (!f.onGround) {
      if (kind === 'light') f.startAttack('airLight');
      continue;
    }
    f.startAttack(kind);
  }
}

function updateFight(dt) {
  // 计时
  game.secondsLeft -= dt;
  if (game.secondsLeft <= 0) {
    game.secondsLeft = 0;
    // 按剩余血量比例判胜：双方 maxHp 不同（绮罗 100、奥林 120），
    // 用绝对 HP 比，满血绮罗也会输；整数交叉相乘比大小，比例相等判平局重打。
    const lhs = game.a.hp * game.b.maxHp;
    const rhs = game.b.hp * game.a.maxHp;
    const winner = lhs === rhs ? null : (lhs > rhs ? game.a : game.b);
    endRound(winner, 'time');
    return;
  }

  // 朝向：站立时永远面对对手
  for (const [f, o] of [[game.a, game.b], [game.b, game.a]]) {
    if (f.onGround && f.state !== 'attack' && f.state !== 'hit' && f.state !== 'ko') {
      f.facing = f.x < o.x ? 1 : -1;
    }
  }

  tryBufferedAttacks();
  const evA = game.a.update(dt, fighterIntent(0, game.a), true);
  const evB = game.b.update(dt, fighterIntent(1, game.b), true);
  if (evA === 'jump') game.sound.playJump();
  if (evB === 'jump') game.sound.playJump();
  if (evA === 'dash' || evB === 'dash') game.sound.playDash();

  // 身体碰撞：两人不能穿过对方，保持最小间距
  const minGap = game.a.halfW + game.b.halfW;
  const gapNow = game.b.x - game.a.x;
  if (Math.abs(gapNow) < minGap) {
    const push = (minGap - Math.abs(gapNow)) / 2;
    const sgn = gapNow >= 0 ? 1 : -1;
    game.a.x -= sgn * push;
    game.b.x += sgn * push;
    game.a.x = Math.max(90 + game.a.halfW, Math.min(1190 - game.a.halfW, game.a.x));
    game.b.x = Math.max(90 + game.b.halfW, Math.min(1190 - game.b.halfW, game.b.x));
  }

  // 命中判定（双向）：把 game.combo 传进去，伤害递减按命中前的连击状态算
  const hitA = resolveCombat(game.a, game.b, fx, game.combo);
  const hitB = resolveCombat(game.b, game.a, fx, game.combo);
  if (hitA && !hitA.blocked) { if (hitA.kind === 'light') game.sound.playLightHit(); else if (hitA.kind === 'heavy') game.sound.playHeavyHit(); }
  if (hitB && !hitB.blocked) { if (hitB.kind === 'light') game.sound.playLightHit(); else if (hitB.kind === 'heavy') game.sound.playHeavyHit(); }
  if ((hitA && hitA.blocked) || (hitB && hitB.blocked)) game.sound.playBlock();
  // 连击：未格挡的命中续连，格挡断连（超时断连见本函数末尾的计时）。
  // 续不续连看命中前受击方是否还在硬直（hit.inHitstun，第 7 轮 P2-2）。
  if (hitA) { if (hitA.blocked) resetCombo(); else registerHit(0, game.b, hitA.inHitstun); }
  if (hitB) { if (hitB.blocked) resetCombo(); else registerHit(1, game.a, hitB.inHitstun); }

  // 冲击波在绝招 startup 结束的判定点生成（动画与飞行物同步）；
  // 若近身拳脚已命中，同一招的波不再重复伤人（只留画面）。
  for (const f of [game.a, game.b]) {
    if (f.def.id === 'olin' && f.state === 'attack' && f.attackKind === 'special' && !f.waveSpawned) {
      if (f.stateT >= f.def.moves.special.startup) {
        f.waveSpawned = true;
        const w = new Wave(f.x + f.facing * 60, f.facing, f.def, f);
        f.wave = w;
        game.waves.push(w);
      }
    }
    if (f.wave && f.attackHasHit) { f.wave.hasHit = true; f.wave = null; }
    if (f.state !== 'attack' || f.attackKind !== 'special') f.wave = null;
  }

  // 冲击波（命中也计连击：波的主人是攻击者）
  for (const w of game.waves) w.update(dt);
  for (const [defender, hits] of [[game.a, resolveWaves(game.waves, game.a, fx, game.combo)], [game.b, resolveWaves(game.waves, game.b, fx, game.combo)]]) {
    for (const h of hits) {
      if (h.blocked) resetCombo();
      else registerHit(h.owner === game.a ? 0 : 1, defender, h.inHitstun);
    }
  }
  game.waves = game.waves.filter((w) => !w.dead);

  // 连击窗口计时（只在对战推进时走，命中停顿期间冻结）
  if (game.combo.t > 0) {
    game.combo.t -= dt;
    if (game.combo.t <= 0) resetCombo();
  }

  // KO 判定
  if (!game.a.alive || !game.b.alive) {
    const winner = game.a.alive ? game.a : game.b.alive ? game.b : null;
    game.sound.playKO();
    endRound(winner, 'ko');
  }
}

function update(dt) {
  game.time += dt;
  game.embers.update(dt, game.time);
  if (game.scene === 'intro') {
    game.introT += dt;
    if (game.introT >= INTRO_TIME) beginFight();
  } else if (game.scene === 'fight') {
    if (game.hitstopT > 0) {
      game.hitstopT -= dt;
    } else {
      updateFight(dt);
    }
  } else if (game.scene === 'roundEnd') {
    game.roundEndT += dt;
    // 结算下落过渡：fighter.update 在 canAct=false 时不跑重力（win/ko 状态
    // 也直接 return），滞空者在这里单独下落，落地 snap。
    for (const f of [game.a, game.b]) {
      if (f.y < GROUND_Y) {
        f.vy += GRAVITY * dt;
        f.y += f.vy * dt;
        if (f.y >= GROUND_Y) { f.y = GROUND_Y; f.vy = 0; f.onGround = true; }
      }
    }
    game.a.update(dt, { move: 0, jump: false, block: false, dashDir: 0 }, false);
    game.b.update(dt, { move: 0, jump: false, block: false, dashDir: 0 }, false);
    if (game.roundEndT >= ROUND_END_TIME) {
      if (game.roundWinner && game.roundWinner.wins >= ROUNDS_TO_WIN) endMatch();
      else if (!game.roundWinner) startRound(); // 平局重打
      else { game.round += 1; startRound(); }
    }
  }
  game.particles.update(dt);
  game.floats.update(dt);
  if (game.shakeT > 0) {
    game.shakeT -= dt;
    if (game.shakeT <= 0) game.shakeMag = 0;
  }
}

// 相机：纯渲染层缩放（第 1 轮 P2-6 安全改法）：以两名格斗者中点为中心
// 放大 1.25 倍，世界坐标一律不动（判定、摆拍、调试手柄都不变）。
// 第 7 轮 P1-1：间距拉大时动态缩小——s = min(1.25, 1280/(间距+2×90))，
// 间距 ≤844 时保持 1.25，最大间距 1028 时约 1.06，两人都能完整入画。
// 第 7 轮 P2-3：top 不再跟随躯干中心，锚定地面（top = 800 − 800/s），
// 跳跃时地面线不动；拉开间距时地面会随缩放下移 ≤30px（取景窗变高所致，
// 不是浮动——top 只随 s 变，不随跳跃变）。
// 取景窗钳制在画布内：左右边缘与天地都不会出画布、不会露出空白；
// HUD、横幅、胜者画面在 restore 之后按屏幕空间画，不受缩放影响。
const CAM_SCALE = 1.25;
function cameraFor(a, b) {
  const gap = Math.abs(a.x - b.x);
  const s = Math.min(CAM_SCALE, CANVAS_W / (gap + 2 * CAM_MARGIN));
  const viewW = CANVAS_W / s;
  const viewH = CANVAS_H / s;
  const mx = (a.x + b.x) / 2;
  const left = Math.max(0, Math.min(CANVAS_W - viewW, mx - viewW / 2));
  const top = Math.max(0, CANVAS_H - viewH);
  return { s, left, top };
}

function render() {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (game.shakeMag > 0) {
    ctx.translate((Math.random() - 0.5) * game.shakeMag, (Math.random() - 0.5) * game.shakeMag);
  }

  if (game.scene === 'title') {
    // 标题画面保持原构图，不缩放（标题截图已定稿，动它风险大于收益）。
    drawStage(ctx, game.embers, game.time);
    drawFighter(ctx, game.a, game.time);
    drawFighter(ctx, game.b, game.time);
    drawTitle(ctx, game.a, game.b, game.time, game.input.mouse);
  } else {
    // 每帧要画的动态对象清单（背景 → 角色 → 冲击波 → 粒子 → 飘字 → 连击 → HUD/横幅）：
    //   drawStage：天空、远山、石台、火把、余烬（stage.js Embers）
    //   drawFighter ×2：两名格斗家（影子、受击闪白、KO 倒地）
    //   drawWaves：奥林绝招的地面冲击波（combat.js Wave）
    //   particles.draw：命中火花 / 格挡火花
    //   floats.draw：伤害数字 / “格挡”飘字
    //   drawCombo：连击大字（跟受击者走）
    //   drawHUD / drawCenterBanner / drawMatchEnd：血条、能量、倒计时、胜点、横幅（屏幕空间）
    const cam = cameraFor(game.a, game.b);
    game.camera = cam;
    ctx.save();
    ctx.translate(-cam.left * cam.s, -cam.top * cam.s);
    ctx.scale(cam.s, cam.s);
    drawStage(ctx, game.embers, game.time);
    drawFighter(ctx, game.a, game.time);
    drawFighter(ctx, game.b, game.time);
    drawWaves(ctx, game.waves, game.time);
    game.particles.draw(ctx);
    game.floats.draw(ctx);
    drawCombo(ctx, game.combo);
    ctx.restore();
    drawHUD(ctx, game.a, game.b, game.secondsLeft, game.round, game.sound.muted);
    if (game.scene === 'intro') {
      drawCenterBanner(ctx, 'ROUND ' + game.round, game.introT > INTRO_TIME * 0.55 ? 'FIGHT!' : 'READY');
    } else if (game.scene === 'roundEnd') {
      if (game.roundWinner) {
        drawCenterBanner(ctx, game.roundEndReason === 'ko' ? 'K.O.!' : '时间到', game.roundWinner.def.nameZh + ' 赢下这一回合');
      } else {
        drawCenterBanner(ctx, '平局', '重新打这一回合');
      }
    } else if (game.scene === 'matchEnd' && game.matchWinner) {
      drawMatchEnd(ctx, game.matchWinner, game.a, game.b, game.input.mouse, game.maxCombo);
    }
    if (game.paused) {
      drawCenterBanner(ctx, '已暂停', '按 P 继续 · R 重开 · Q 回标题');
    }
  }
  ctx.restore();
}

// 摆拍模式：按 ?shot= 摆好场面，画一帧，标记就绪，循环冻结。
const shot = shotParam();
if (shot) {
  stageShot(game, shot);
  render();
  markReady();
} else {
  toTitle();
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  // 固定步长累加：每帧按 1/60 秒步进推进逻辑，低帧率下多步追赶，
  // 游戏按真实时间跑，不再因 dt 上限变成慢动作；积压超过 5 步就丢弃。
  const loop = (now) => {
    const frame = Math.min(0.1, (now - last) / 1000);
    last = now;
    handleClicks();
    if (!game.paused) {
      acc += frame;
      let n = 0;
      while (acc >= STEP && n < 5) { update(STEP); acc -= STEP; n++; }
      if (n === 5) acc = 0;
    } else {
      acc = 0;
    }
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
