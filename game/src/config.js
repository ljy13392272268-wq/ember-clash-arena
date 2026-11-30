// config.js — Ember Clash 的全部数值与两名格斗家的定义集中在这里。
// 调数值只改这一个文件：移动速度、伤害、判定距离、出招时间全在这里。

export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const GROUND_Y = 640;
export const ARENA_LEFT = 90;
export const ARENA_RIGHT = 1190;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;
export const ENERGY_MAX = 100;
export const SPECIAL_COST = 50;
export const BLOCK_CHIP = 0.15;
export const GRAVITY = 2400;
export const FIGHTER_HALF_W = 34;

// 出招表：damage 伤害，range 判定距离（像素），startup 出招帧前摇，
// active 命中判定持续，recovery 收招，hitstun 命中硬直，blockstun 格挡硬直，
// knockback 击退速度，energy 命中积攒的能量。时间单位都是秒。
export const KIRA = {
  id: 'kira',
  name: 'KIRA',
  nameZh: '绮罗',
  title: '快攻剑客',
  hp: 100,
  walkSpeed: 265,
  dashSpeed: 720,
  jumpVel: 950,
  halfW: 30,
  colors: {
    main: '#e8442e', dark: '#8f1f12', light: '#ff8a3d',
    accent: '#ffc93d', cloth: '#ffd76a', skin: '#f2c79b', hair: '#ff5a1f',
  },
  moves: {
    light:   { damage: 6,  range: 100, startup: 0.09, active: 0.08, recovery: 0.14, hitstun: 0.38, blockstun: 0.16, knockback: 100, energy: 8,  hitstop: 0.055 }, // v9：轻击硬直 0.34→0.38（P2-2 硬直门控后 8 连链容错约 75ms→104ms）
    sweep:   { damage: 8,  range: 118, startup: 0.17, active: 0.08, recovery: 0.34, hitstun: 0.40, blockstun: 0.24, knockback: 140, energy: 8,  hitstop: 0.06 }, // v10：扫腿（下+轻击），破站防，只认蹲防
    heavy:   { damage: 12, range: 118, startup: 0.22, active: 0.10, recovery: 0.30, hitstun: 0.48, blockstun: 0.24, knockback: 320, energy: 12, hitstop: 0.11 },
    special: { damage: 22, range: 150, startup: 0.16, active: 0.22, recovery: 0.42, hitstun: 0.70, blockstun: 0.30, knockback: 480, energy: 0,  hitstop: 0.16, lunge: 640 },
    airLight:{ damage: 6,  range: 88,  startup: 0.07, active: 0.14, recovery: 0.10, hitstun: 0.30, blockstun: 0.16, knockback: 110, energy: 8,  hitstop: 0.05 },
    throw:   { damage: 10, range: 95, startup: 0.12, active: 0.10, recovery: 0.34, hitstun: 0.60, blockstun: 0, knockback: 420, energy: 10, hitstop: 0.12 }, // v12：投技——近身无视一切格挡，跳跃可躲，击倒
  },
};

export const OLIN = {
  id: 'olin',
  name: 'OLIN',
  nameZh: '奥林',
  title: '重装斗士',
  hp: 120,
  walkSpeed: 195,
  dashSpeed: 560,
  jumpVel: 860,
  halfW: 42,
  colors: {
    main: '#4a6b7a', dark: '#24343e', light: '#7fa3b5',
    accent: '#9fb4c0', cloth: '#5d7d8c', skin: '#d9b48f', hair: '#3a4a52',
  },
  moves: {
    light:   { damage: 8,  range: 110, startup: 0.14, active: 0.09, recovery: 0.20, hitstun: 0.42, blockstun: 0.18, knockback: 110, energy: 8,  hitstop: 0.06 }, // v9：轻击硬直 0.38→0.42（同上，保持对称）
    sweep:   { damage: 8,  range: 128, startup: 0.24, active: 0.08, recovery: 0.40, hitstun: 0.44, blockstun: 0.24, knockback: 140, energy: 8,  hitstop: 0.06 }, // v10：扫腿（下+轻击），破站防，只认蹲防
    heavy:   { damage: 16, range: 122, startup: 0.32, active: 0.11, recovery: 0.38, hitstun: 0.52, blockstun: 0.26, knockback: 380, energy: 12, hitstop: 0.12 },
    special: { damage: 28, range: 90,  startup: 0.30, active: 0.12, recovery: 0.55, hitstun: 0.80, blockstun: 0.34, knockback: 560, energy: 0,  hitstop: 0.18, waveSpeed: 620, waveRange: 560 },
    airLight:{ damage: 8,  range: 92,  startup: 0.09, active: 0.15, recovery: 0.12, hitstun: 0.34, blockstun: 0.18, knockback: 140, energy: 8,  hitstop: 0.06 },
    throw:   { damage: 10, range: 95, startup: 0.12, active: 0.10, recovery: 0.34, hitstun: 0.60, blockstun: 0, knockback: 420, energy: 10, hitstop: 0.12 }, // v12：投技——近身无视一切格挡，跳跃可躲，击倒
  },
};

// 盔甲：奥林被打时硬直更短，不容易被连到死。
export const ARMOR_HITSTUN_FACTOR = { kira: 1.0, olin: 0.72 };

// 连击伤害递减（第 7 轮 P0-1）：同一 combo 的第 n 段伤害 ×0.9^(n-1)，最低 40%。
// 墙角后坐：受击方被墙钳住时，每段把攻击者向后推 14px。
export const COMBO_DAMAGE_DECAY = 0.9;
export const COMBO_DAMAGE_MIN = 0.40;
export const WALL_RECOIL_PX = 14;

// 投技射程（v12）：中心间距 ≤95px 才抓得到；两人贴身最小间距 72px，
// 所以投技只在贴身时成立；跳跃可躲（resolveThrow 要求受击方在地面）。
export const THROW_RANGE = 95;

// 相机动态缩放（第 7 轮 P1-1）：拉开间距时按需缩小，保证两人都在画内；
// margin 是两人身体外侧各留的世界边距。
export const CAM_MARGIN = 90;

// 命中停顿与震动（秒 / 像素）
export const HITSTOP_KO = 0.28;
export const SHAKE_HEAVY = 7;
export const SHAKE_SPECIAL = 11;
export const SHAKE_KO = 14;

// 画面流程里各段停留时间（秒）
export const INTRO_TIME = 1.6;
export const ROUND_END_TIME = 2.6;
export const MATCH_END_DELAY = 1.2;

// 标题与胜者画面上两个按钮的位置（逻辑坐标，画布 1280x800）
export const START_BUTTON = { x: 490, y: 600, w: 300, h: 64 };
export const REMATCH_BUTTON = { x: 440, y: 590, w: 400, h: 64 };
export const TITLE_BUTTON = { x: 490, y: 672, w: 300, h: 48 };
export const MODE_ROW = { x: 440, y: 744, w: 400, h: 32 }; // 标题画面模式切换行（点击切换双人对战 / 对战电脑）

// v11：选人 / 训练场按钮（标题屏与开始按钮并排三枚）与水墨主题切换（右上角）
// 合并调整：选人/训练场按钮从开始按钮下方（y 676）移到与开始按钮同行（y 600），
// 避免与 v10 的规则行（700/730）与模式行（744）重叠；三枚按钮各 280 宽、间距 30。
export const SELECT_BUTTON = { x: 180, y: 600, w: 280, h: 64 };
export const TRAINING_BUTTON = { x: 820, y: 600, w: 280, h: 64 };
export const THEME_BUTTON = { x: 1072, y: 16, w: 192, h: 36 };
