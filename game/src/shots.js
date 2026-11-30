// shots.js — 截图摆拍：按地址参数 ?shot= 摆出四种定格场面并冻结，
// 画好第一帧就标记页面就绪，方便截图脚本读取。
//   ?shot=title    标题画面：两人对峙摆姿势
//   ?shot=brawl    激战：近身交手，火花四溅，双方血量一半左右
//   ?shot=special  绝招瞬间：奥林在右放冲击波，绮罗在左起跳躲（与封面左右反过来）
//   ?shot=finish   终结：一方倒地，另一方胜利姿势，胜者大字居中
//   ?shot=select   v11 选人屏：P1 已锁定绮罗，P2 在奥林上未锁定
//   ?shot=training v11 训练场：P1 轻击命中格挡中的假人，帧数据表 + 输入历史可见
//   ?shot=ink      v11 水墨主题标题：纸底墨色 + 朱红印日
//   ?shot=throw    v12 投技命中瞬间：绮罗贴身抱摔，奥林被抓起击飞

import { GROUND_Y } from './config.js';
import { Wave } from './combat.js';
import { setTheme } from './theme.js';
import { createSelectState } from './select.js';
import { createTrainingState } from './training.js';

export const SHOT_SCENES = ['title', 'brawl', 'special', 'finish', 'select', 'training', 'ink', 'throw'];

export function shotParam() {
  const v = new URLSearchParams(window.location.search).get('shot');
  return SHOT_SCENES.includes(v) ? v : null;
}

// 摆好场面：直接改游戏状态，不经过正常对打流程。
// 返回摆好的 scene 名，供主循环冻结用。
export function stageShot(game, scene) {
  const { a, b, fx } = game;
  if (scene === 'title') {
    game.scene = 'title';
    a.reset(270, 1); b.reset(1010, -1);
    a.state = 'idle'; b.state = 'idle';
    return 'title';
  }
  // v11：水墨主题标题（纸底墨色 + 朱红印日，标题布局与余烬版相同）
  if (scene === 'ink') {
    setTheme('ink');
    game.scene = 'title';
    a.reset(270, 1); b.reset(1010, -1);
    a.state = 'idle'; b.state = 'idle';
    return 'ink';
  }
  // v11：选人屏（P1 已锁定绮罗，P2 停在奥林未锁定，两枚角标状态都看得到）
  if (scene === 'select') {
    game.scene = 'select';
    game.select = createSelectState();
    game.select.p1Locked = true;
    game.selA.reset(230, 1); game.selB.reset(1050, -1);
    game.selA.state = 'idle'; game.selB.state = 'idle';
    game.frozen = true;
    return 'select';
  }
  // v11：训练场（P1 轻击命中格挡中的假人；帧数据表、输入历史、∞ 计时都可见）
  if (scene === 'training') {
    game.scene = 'training';
    game.training = createTrainingState();
    game.training.frame = 187;
    game.training.history = [
      { frame: 12, label: 'D 右移' }, { frame: 48, label: 'F 轻击' },
      { frame: 61, label: 'F 轻击' }, { frame: 96, label: 'G 重击' },
      { frame: 120, label: 'W 跳' }, { frame: 150, label: 'F 轻击' },
      { frame: 161, label: 'H 绝招' }, { frame: 187, label: 'F 轻击' },
    ];
    a.reset(560, 1); b.reset(680, -1);
    a.hp = 100; b.hp = 96;
    a.energy = 50; b.energy = 100;
    a.state = 'attack'; a.stateT = 0.13; a.attackKind = 'light'; a.attackHasHit = true;
    b.state = 'block'; b.blocking = true; b.flashT = 0;
    fx.sparks(648, GROUND_Y - 110, '#7fd4ff', 10);
    fx.floatText(648, GROUND_Y - 160, '格挡', '#9fdcff');
    game.secondsLeft = Infinity;
    game.frozen = true;
    return 'training';
  }
  game.scene = 'fight';
  game.round = 1;
  if (scene === 'brawl') {
    // v10 封面：绮罗扫腿命中奥林（第 2 击，2 连段），火花贴地。
    a.reset(560, 1); b.reset(660, -1);
    a.hp = 52; b.hp = 58;
    a.energy = 50; b.energy = 50;
    a.state = 'attack'; a.stateT = 0.21; a.attackKind = 'sweep'; a.attackHasHit = true;
    // 第 4 轮 P2-4：封面奥林全身白闪。注意闪光是二值的（flashT > 0 即全身
    // 纯白，没有“退到 26%”的中间态），而摆拍只画一帧、不跑 update，任何
    // flashT > 0 都会整张定格在全白——所以摆拍直接关掉闪光，受击仍靠
    // 火花 + 伤害数字 + 受击姿势表达。
    b.state = 'hit'; b.stateT = 0.05; b.hitstun = 0.3; b.flashT = 0;
    fx.sparks(648, GROUND_Y - 30, '#ffb13d', 26);
    fx.sparks(648, GROUND_Y - 12, '#ff8a3d', 14);
    fx.floatText(648, GROUND_Y - 80, '8', '#ffffff');
    // 连击摆拍：这一帧是 2 连段的第 2 击（绮罗扫腿命中奥林，奥林受击中），
    // 大字 “2 HITS!” 跟受击者走，与真实对打里同一帧的状态一致。
    game.combo.count = 2; game.combo.t = 0.8; game.combo.by = 0; game.combo.victim = b;
    game.secondsLeft = 37;
  } else if (scene === 'special') {
    // 奥林放冲击波、绮罗起跳躲：与封面左右反过来。
    // 奥林在右（x=830）朝左发波，刚过判定点（stateT 0.31 ≥ startup 0.30），
    // 第 4 轮 P2-3：波先推进 0.2 秒（620×0.2=124px）到 x≈646，正在奥林
    // 拳前约 100px 处，“拳→波”读得出来；绮罗在左（x=620）腾空 116px，
    // 正从波的上方跃过。
    a.reset(620, 1); b.reset(830, -1);
    a.hp = 70; b.hp = 55;
    a.energy = 50; b.energy = 0; // 奥林刚放完绝招，能量耗尽
    a.state = 'jump'; a.stateT = 0.3; a.y = GROUND_Y - 116; a.vy = -220; a.onGround = false;
    b.state = 'attack'; b.stateT = 0.31; b.attackKind = 'special'; b.attackHasHit = true;
    const w = new Wave(b.x - 60, -1, b.def, b);
    w.update(0.2);
    game.waves.push(w);
    fx.sparks(w.x - 20, GROUND_Y - 26, '#ffb13d', 22);
    fx.sparks(w.x - 44, GROUND_Y - 12, '#ff8a3d', 14);
    game.secondsLeft = 24;
  } else if (scene === 'throw') {
    // 投技命中瞬间：绮罗贴身抱摔（stateT 0.16 在判定窗内），奥林被抓起、向后击飞。
    a.reset(600, 1); b.reset(690, -1);
    a.hp = 80; b.hp = 70; // 奥林刚吃一记投技 10 伤
    a.energy = 30; b.energy = 40;
    a.state = 'attack'; a.stateT = 0.16; a.attackKind = 'throw'; a.attackHasHit = true;
    b.state = 'hit'; b.stateT = 0.1; b.hitstun = 0.6; b.flashT = 0;
    fx.sparks(668, GROUND_Y - 110, '#ff5a3d', 26);
    fx.sparks(668, GROUND_Y - 80, '#ffb13d', 14);
    fx.floatText(668, GROUND_Y - 160, '投技！', '#ffb13d');
    fx.floatText(668, GROUND_Y - 192, '10', '#ffffff');
    game.secondsLeft = 45;
  } else if (scene === 'finish') {
    a.reset(360, 1); b.reset(930, -1);
    a.hp = 38; b.hp = 0;
    a.energy = 50; b.energy = 20;
    a.wins = 2; b.wins = 0;
    a.state = 'win'; a.stateT = 0;
    b.state = 'ko'; b.stateT = 0;
    game.scene = 'matchEnd';
    game.matchWinner = a;
    // 胜者画面摆拍：本场最高连击（绮罗 3 连、奥林 1 连），与胜者行一致。
    game.maxCombo = [3, 1];
    // 第 10 轮赛后统计摆拍：与比分 2:0、最高连击 3/1 自洽的整场数据；
    // 逐回合行：两回合都是绮罗 K.O. 获胜。
    game.stats = { hits: [14, 9], damage: [96, 58], blocked: [3, 5], counters: [2, 1] };
    game.roundLog = [
      { round: 1, winner: '绮罗', reason: 'ko' },
      { round: 2, winner: '绮罗', reason: 'ko' },
    ];
    game.secondsLeft = 0;
  }
  game.frozen = true;
  return scene;
}

// 画好第一帧后调用：标记页面就绪，截图脚本据此拍照。
export function markReady() {
  document.documentElement.setAttribute('data-ready', 'ready');
}
