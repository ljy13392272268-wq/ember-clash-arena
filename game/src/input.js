// input.js — 键盘与鼠标输入：按键状态、输入缓冲、双点方向冲刺。
// 两名玩家各一套键位；P1 左手，P2 右手方向键区。

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};
export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'Semicolon',
};

const BUFFER_WINDOW = 0.14; // 输入缓冲：提前 0.14 秒按出招键也不会丢
const DASH_WINDOW = 0.28;   // 双点同一方向判定为冲刺的时间窗

export class Input {
  constructor() {
    this.down = new Set();
    // 每名玩家一个出招缓冲队列：{ kind, time }
    this.buffers = [ [], [] ];
    // 每名玩家最近一次方向键按下：{ dir, time }，用于双点冲刺
    this.lastTap = [ null, null ];
    this.dashQueued = [ null, null ]; // 'left' | 'right' | null
    this.mouse = { x: 0, y: 0, clicked: false };
    this.onKeyDown = null; // (code) => void，由主循环接管全局键
    this._onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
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
    if (code === keys.light) this.buffers[p].push({ kind: 'light', time: now });
    else if (code === keys.heavy) this.buffers[p].push({ kind: 'heavy', time: now });
    else if (code === keys.special) this.buffers[p].push({ kind: 'special', time: now });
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

  // 取出该玩家缓冲里最老的一招（过期作废）
  takeBufferedMove(p) {
    const now = performance.now() / 1000;
    const buf = this.buffers[p];
    while (buf.length && now - buf[0].time > BUFFER_WINDOW) buf.shift();
    return buf.length ? buf.shift().kind : null;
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

  takeClick() {
    const c = this.mouse.clicked;
    this.mouse.clicked = false;
    return c ? { x: this.mouse.x, y: this.mouse.y } : null;
  }

  clearBuffers() {
    this.buffers = [ [], [] ];
    this.dashQueued = [ null, null ];
  }
}
