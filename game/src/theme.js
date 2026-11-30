// theme.js — 画面主题：默认余烬（Ember），可切换水墨（INK）。
// 只换配色，不改玩法；默认关闭，标题屏按 I 或点按钮切换。
// v11 新增：选人/训练/画风三项里的画风主题。

export const themeState = { current: 'ember' };

export function isInk() {
  return themeState.current === 'ink';
}

export function toggleTheme() {
  themeState.current = isInk() ? 'ember' : 'ink';
  return themeState.current;
}

export function setTheme(name) {
  if (name === 'ink' || name === 'ember') themeState.current = name;
  return themeState.current;
}

// 水墨主题下的角色配色：墨色为主，绮罗一点朱红印、奥林一点黛蓝。
export function inkColors(def) {
  if (def.id === 'kira') {
    return {
      main: '#2e2a26', dark: '#171412', light: '#6f675c',
      accent: '#b03030', cloth: '#d9d0bd', skin: '#e8dcc8', hair: '#1c1a18',
    };
  }
  return {
    main: '#3c4148', dark: '#23262b', light: '#7d858e',
    accent: '#46587a', cloth: '#c9c2b2', skin: '#d9c9ae', hair: '#23262b',
  };
}

// 替身配色（镜像对局：同角色的 P2 压暗 30%，两人分得清）。
export function altColors(c) {
  const out = {};
  for (const k of Object.keys(c)) out[k] = shade(c[k], 0.7);
  return out;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}
