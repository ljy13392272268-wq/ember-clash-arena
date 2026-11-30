# Ember Clash · 余烬对决

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ljy13392272268-wq/ember-clash-arena/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ljy13392272268-wq/ember-clash-arena/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

原创 2D 双人对战格斗游戏：快攻剑客**绮罗**对重装斗士**奥林**，在黄昏悬崖「余烬山脊」上三局两胜、每局 60 秒。轻击、重击、扫腿、投技、绝招、格挡减伤、完美格挡、跳跃、双点方向冲刺、命中停顿、屏幕震动、火花与飘字、能量槽、赛后统计、反馈标签、帧优势、对战电脑、选人、训练场、水墨主题、合成音效——全部现写现画，零网络请求，桌面浏览器打开就能玩。

## 玩法

```sh
node serve.ts
```

打开 http://localhost:8080。

## 操作

| 玩家 | 移动 | 跳 | 格挡（按住） | 轻击 | 重击 | 绝招（能量满一段） | 扫腿（格挡+轻击） | 投技 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 绮罗 | A / D | W | S | F | G | H | S + F | V |
| P2 奥林 | ← / → | ↑ | ↓ | K | L | 分号 (;) | ↓ + K | N |

回车开始（也可以点标题上的开始按钮），P 暂停，R 重开，Q 回标题，M 静音。标题画面按 C 或点模式行可切换对战电脑；按 E 进选人、T 进训练场、I 切换水墨主题。胜者画面点「再打一场」可以重开。

## 规则要点

- 三局两胜，每局 60 秒倒计时；一方血量归零或时间到，剩余血量比例高者赢下回合，平局重打。
- 格挡只防正面攻击，只受 15% 擦伤；背后受击不防。跳跃可以躲开奥林绝招的地面冲击波。
- 完美格挡：格挡键按下 6 帧内挡住攻击，能量 +10（对扫腿无效——扫腿只能蹲防）。
- 扫腿：按住格挡再按轻击，低扫破站防（只认蹲防：按住后退方向 + 格挡才算格挡，只受 15% 擦伤）；跳起来能躲，打空收招慢、会被罚。扫腿不进轻击取消链。
- 投技（V / N）：近身无视一切格挡（站防与蹲防都破），跳跃可躲，打空有明显收招；命中 10 伤并击倒。
- 选人：标题画面按 E（或点按钮）进选人屏，P1/P2 各选一边，镜像对局 P2 用压暗替身配色；两人确认后回车开打。
- 训练场：标题画面按 T 进训练场，假人不攻击（↓ 格挡、↑ 跳），帧数据表 + 输入历史 + 无限计时；假人倒地后自动重置。
- 水墨主题：标题画面按 I（或点右上角按钮）切换水墨/余烬外观，只换配色、不改玩法。
- 反馈标签：本场首中显示 FIRST ATTACK；对方出招前摇中被命中显示 COUNTER；对方打空后 0.5 秒内命中显示 WHIFF PUNISH；每次未格挡命中贴一行帧优势小字 ±Nf ON HIT（受击硬直 − 攻击者剩余收招）。
- 血条印当前血量 / 上限，能量条旁印百分比；上次命中招式 + 帧优势印在能量条下（招式名 + ±Nf）。决胜局计时下方写 FINAL ROUND，胜场金色圆点在血条下。
- 终场统计：HITS / DAMAGE / BLOCKED / COUNTERS / BEST COMBO 两列 + 逐回合行（Round N: 胜者 — K.O. / TIME）。
- 标题屏招式表：6 招（轻/重/扫腿/投技/空轻/绝招）的 STARTUP / RECOVER / REACH / DMG（绮罗 / 奥林两列），另有一行特性：2 FIGHTERS · 60S · BEST OF 3 · SWEEP · THROW · VS CPU。
- 对战电脑：标题画面按 C 或点模式行切换，电脑操控奥林；默认双人对战。
- 命中与被命中都会积攒能量，满 50（一段）可以放绝招：绮罗向前突进连环斩 22 伤，奥林砸出贴地冲击波 28 伤。
- 连击：趁受击方硬直未消再次命中可续连（窗口最长 0.8 秒），轻击命中后收招可直接接下一发轻击；受击方在连段中无法行动，格挡或超时会断连。
- 绮罗出手快、移动快、伤害低；奥林出手慢、伤害高、被打时硬直更短。

## 文件

- `game/src/config.js` — 全部数值与两名角色的定义
- `game/src/input.js` — 键盘鼠标、输入缓冲、双点冲刺
- `game/src/audio.js` — Web Audio 合成音效
- `game/src/fighter.js` — 角色状态机
- `game/src/cpu.js` — 电脑对手决策（VS CPU）
- `game/src/combat.js` — 攻击判定、伤害、格挡、能量、停顿与震动；帧优势、反击/打空惩罚判定、完美格挡、投技
- `game/src/stage.js` — 余烬山脊舞台与余烬粒子；水墨主题换纸底 + 墨色
- `game/src/theme.js` — 画面主题（余烬/水墨）与配色切换
- `game/src/select.js` — 角色选择屏：两张角色卡、属性条、选边
- `game/src/training.js` — 训练场：帧数据表、输入历史、无限计时
- `game/src/render.js` — 角色、血条（印血量）、火花、飘字（大小字）、回合牌与胜者画面、标题招式表、赛后统计表、选人屏、训练场覆盖层、水墨主题
- `game/src/shots.js` — 八种截图摆拍场面（标题/对打/绝招/终结/选人/训练/水墨/投技）
- `game/src/main.js` — 主循环与回合流程；赛后统计、反馈标签、格挡边沿与打空记录；选人/训练场流程、投技判定
- `main.ts` — 投稿主程序：复制 game/ 与 screenshots/，写出 dossier.json

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
