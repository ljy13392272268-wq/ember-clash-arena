// main.ts — Ember Clash 的投稿主程序（Node 22，只用标准库）。
// 把 game/ 与 screenshots/ 复制到输出目录，再用工具包的投稿库写出 dossier.json。
// 用法：MAKEFUN_OUTPUT_DIR=out node main.ts（不设则写 /output）。
// 两次运行必须写出字节完全相同的输出：复制按固定顺序进行，dossier 由库写出。

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// 投稿检查的上限：与赏金规则一致。
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`ember-clash main.ts: ${message}`);
  process.exit(1);
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) fail('仓库里没有 game/ 目录');
if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) fail('仓库里没有 screenshots/ 目录');
if (!existsSync(join(gameDir, 'index.html'))) fail('game/ 里没有 index.html');

// 评分器里 outDir（/output）是 root 拥有的挂载点：程序不能删除、重建或 chmod
// 它本身，rmSync(outDir) 会 EACCES 导致 exit 1。它一开始就是空的，所谓“清空”
// 只能删里面的条目；目录本身只在不存在时才创建。
if (!existsSync(outDir)) {
  mkdirSync(outDir, { recursive: true });
} else {
  // 第 5 轮 P2-2：逐条删、逐条包 try/catch。挂载点 0755 或 1777 sticky 有 root
  // 残留时 rmSync 抛 EACCES（force 不吞 EACCES），要打出明确原因而不是原始栈。
  for (const entry of readdirSync(outDir)) {
    try {
      rmSync(join(outDir, entry), { recursive: true, force: true });
    } catch {
      fail(`挂载点里 ${entry} 删不掉：挂载点须对 uid 65534 可写、非 sticky 或无 root 残留`);
    }
  }
}
try {
  cpSync(gameDir, join(outDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outDir, 'screenshots'), { recursive: true });
} catch {
  // 同一类失败：0755 挂载点在 cpSync 处 EACCES，同样只报明确原因。
  fail('挂载点不可写：/output 须对 uid 65534 可写才能拷入 game/ 与 screenshots/');
}

let dossier: Uint8Array;
try {
  dossier = buildDossier(outDir, caps);
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  fail(`写 dossier.json 失败：${detail}`);
}
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`ember-clash: wrote ${outDir} (dossier.json ${dossier.byteLength} bytes)`);
