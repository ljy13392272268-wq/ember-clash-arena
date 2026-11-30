// input.js — 键盘与鼠标输入：按键状态、输入缓冲、双点方向冲刺。
// 两名玩家各一套键位；P1 左手，P2 右手方向键区。

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH', throw: 'KeyV',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'Semicolon', throw: 'KeyN',
};

// 输入缓冲：出招意图锁存——收招/硬直期按下的出招键不会过期丢掉，
// 只保留最新一次，等可行动的第一帧再执行（tryBufferedAttacks 只在
// 可行动状态才取，所以锁存期间不会误触发）。双点冲刺仍用时间窗。
const DASH_WINDOW = 0.28;   // 双点同一方向判定为冲刺的时间窗

export class Input {
  constructor() {
    this.down = new Set();
    // 每名玩家一个出招锁存槽：最新一次的出招意图（'light' | 'heavy' | 'special' | 'sweep' | 'throw' | null）
    this.buffers = [ null, null ];
    // 每名玩家最近一次方向键按下：{ dir, time }，用于双点冲刺
    this.lastTap = [ null, null ];
    this.dashQueued = [ null, null ]; // 'left' | 'right' | null
    this.mouse = { x: 0, y: 0, clicked: false };
    this.keyLog = []; // v11：训练场输入历史——每次按键的 code，按进入顺序排
    this.onKeyDown = null; // (code) => void，由主循环接管全局键
    this._onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      this.keyLog.push(e.code);
      this._feedBuffer(e.code);
      if (this.onKeyDown) this.onKeyDown(e.code);
    };
    this._onKeyUp = (e) => this.down.delete(e.code);
    this._onMouseMove = (e) => {
      const r = e.target.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (1280 / r.width);
      this.mouse.y = (e.clientY - r.top) * (800 / r.height);
    };
    this._onMouseDown = (e) => { this._onMouseMove(e); this.mouse.clicked = true; };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
  }

  _playerOf(code) {
    if (Object.values(P1_KEYS).includes(code)) return 0;
    if (Object.values(P2_KEYS).includes(code)) return 1;
    return -1;
  }

  _feedBuffer(code) {
    const p = this._playerOf(code);
    if (p < 0) return;
    const keys = p === 0 ? P1_KEYS : P2_KEYS;
    const now = performance.now() / 1000;
    // 出招键：锁存最新意图，覆盖旧的，不设过期时间。
    // v10 扫腿：按住格挡键（S/↓）时按轻击，锁存 sweep 而不是 light。
    if (code === keys.light) this.buffers[p] = this.down.has(keys.block) ? 'sweep' : 'light';
    else if (code === keys.heavy) this.buffers[p] = 'heavy';
    else if (code === keys.special) this.buffers[p] = 'special';
    else if (code === keys.throw) this.buffers[p] = 'throw'; // v12：投技也走同一套锁存
    else if (code === keys.left || code === keys.right) {
      const dir = code === keys.left ? 'left' : 'right';
      const prev = this.lastTap[p];
      if (prev && prev.dir === dir && now - prev.time < DASH_WINDOW) {
        this.dashQueued[p] = dir;
        this.lastTap[p] = null;
      } else {
        this.lastTap[p] = { dir, time: now };
      }
    }
  }

  // 取出该玩家锁存的出招意图（没有则 null）；取一次就清空。
  // 调用方只在可行动时取，所以这里不设过期时间。
  takeBufferedMove(p) {
    const kind = this.buffers[p];
    this.buffers[p] = null;
    return kind;
  }

  // 只看不取：轻击取消窗口判断用，不消耗锁存。
  peekBufferedMove(p) {
    return this.buffers[p];
  }

  takeDash(p) {
    const d = this.dashQueued[p];
    this.dashQueued[p] = null;
    return d;
  }

  held(p, action) {
    const keys = p === 0 ? P1_KEYS : P2_KEYS;
    return this.down.has(keys[action]);
  }

  // 取出自上次取后新按下的键（训练场输入历史用）；取一次就清空。
  takeKeyLog() {
    const l = this.keyLog;
    this.keyLog = [];
    return l;
  }

  takeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c ? { x: this.mouse.x, y: this.mouse.y } : null;
  }

  clearBuffers() {
    this.buffers = [ null, null ];
    this.dashQueued = [ null, null ];
    this.keyLog = [];
  }
}
