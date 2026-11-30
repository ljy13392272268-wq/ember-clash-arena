# Ember Clash · 余烬对决

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ljy13392272268-wq/ember-clash-arena/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ljy13392272268-wq/ember-clash-arena/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

原创 2D 双人对战格斗游戏：快攻剑客**绮罗**对重装斗士**奥林**，在黄昏悬崖「余烬山脊」上三局两胜、每局 60 秒。轻击、重击、绝招、格挡减伤、跳跃、双点方向冲刺、命中停顿、屏幕震动、火花与飘字、能量槽、合成音效——全部现写现画，零网络请求，桌面浏览器打开就能玩。

## 玩法

```sh
node serve.ts
```

打开 http://localhost:8080。

## 操作

| 玩家 | 移动 | 跳 | 格挡（按住） | 轻击 | 重击 | 绝招（能量满一段） |
| --- | --- | --- | --- | --- | --- | --- |
| P1 绮罗 | A / D | W | S | F | G | H |
| P2 奥林 | ← / → | ↑ | ↓ | K | L | 分号 (;) |

回车开始（也可以点标题上的开始按钮），P 暂停，R 重开，Q 回标题，M 静音。胜者画面点「再打一场」可以重开。

## 规则要点

- 三局两胜，每局 60 秒倒计时；一方血量归零或时间到，剩余血量比例高者赢下回合，平局重打。
- 格挡只防正面攻击，只受 15% 擦伤；背后受击不防。跳跃可以躲开奥林绝招的地面冲击波。
- 命中与被命中都会积攒能量，满 50（一段）可以放绝招：绮罗向前突进连环斩 22 伤，奥林砸出贴地冲击波 28 伤。
- 连击：趁受击方硬直未消再次命中可续连（窗口最长 0.8 秒），轻击命中后收招可直接接下一发轻击；受击方在连段中无法行动，格挡或超时会断连。
- 绮罗出手快、移动快、伤害低；奥林出手慢、伤害高、被打时硬直更短。

## 文件

- `game/src/config.js` — 全部数值与两名角色的定义
- `game/src/input.js` — 键盘鼠标、输入缓冲、双点冲刺
- `game/src/audio.js` — Web Audio 合成音效
- `game/src/fighter.js` — 角色状态机
- `game/src/combat.js` — 攻击判定、伤害、格挡、能量、停顿与震动
- `game/src/stage.js` — 余烬山脊舞台与余烬粒子
- `game/src/render.js` — 角色、血条、火花、飘字、回合牌与胜者画面
- `game/src/shots.js` — 四种截图摆拍场面
- `game/src/main.js` — 主循环与回合流程
- `main.ts` — 投稿主程序：复制 game/ 与 screenshots/，写出 dossier.json

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
