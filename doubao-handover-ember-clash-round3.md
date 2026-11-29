# 格斗 第3轮评审 — Ember Clash v3 交接

赏金：make.fun best-two-player-fighting-game-20261129-1200（$100，截止 2026-11-30 20:00 北京时间）
仓库：https://github.com/ljy13392272268-wq/ember-clash-arena（公开）
评审对象：远端 main HEAD **4f07cbfb2328d157df87244dba5a3c3b2b9d6fbf**（内容与本地提交 7ffd376 相同）
上一轮：第2轮评审 2026-11-30 03:33，结论 游戏本体 CAN SUBMIT、无 P0，新发现 3 个 P1 + 3 个 P2

## 第2轮的新问题，全已修（请逐项实测复核）

### P1-1 时间到按绝对 HP 判胜
- 改法：main.js 计时归零处改按 hp/maxHp 比例判胜，整数交叉相乘比大小（a.hp*b.maxHp vs b.hp*a.maxHp，无浮点误差），比例相等判平局重打本回合。
- endRound：只有 reason === 'ko' 才让败者 fallDown()；时间到的败者改站着 idle（喘息），满血被判负不再躺下。
- 实测：满血耗到 60 秒判平局 wins 0:0、两人 idle 不倒地；奥林 120→108（比例 0.9）后时间到，绮罗 wins 1:0、胜者 win 姿势、败者 idle 站着。

### P1-2 暂停中按 R 重开卡在 paused
- 改法：startMatch() 里加 game.paused = false（toTitle 本来就清，只有这条路径漏）。
- 实测：fight 中 P 暂停再按 R，paused=false、scene=intro→fight、计时 59 恢复走动，无叠字（截图 pause-r.png 已看过，只有 ROUND 1 回合牌）。

### P1-3 空中轻击在跳跃顶点打不到站地对手
- 改法：combat.js 里 airLight 单独判定，不再复用地面手部高度；fighter.js 空中出招落地时 airLight 不取消，贴地继续打完（其它空中出招落地照旧取消）；airLight 垂直判定改成脚底或手部任一对上躯干中心就算（顶点用脚底、落地后继续的招用手部）。地面轻击判定一行没动。
- 实测：跳跃顶点按 F，action=airLight，hp2 120→114；接近落地按 F，action=airLight，hp2 120→114。
- 注意（请勿再报）：我方专测 d2（接近落地按 F）第一次重跑 11/12，d2 一项没过；但定点复核 3 次全过（按时 y1=590，airLight 出现，hp2 120→114）。原因是测试轮询本身：CDP 快照间隔会冲到 82–95ms，而原测试的按压窗口只有约 60ms，轮询直接跳过了窗口、F 根本没按下去（action=null、血量不动），不是游戏 bug。请用你自己的方法复核 d2，不要只看旧脚本的结果。

### P2-1 特殊截图没拍出“从波上跃过”
- 改法：shots.js 的 special 场景，波生成后先 update(0.5) 推进 310px，到绮罗身前约 30px 处（x≈460），正从她身下经过；左右反转保留。4 张截图全部重拍。
- 实测：我方亲眼看过 3-special，波现在就在绮罗身下前方约 30px 处、带拖尾，分明是“跃过”。

### P2-2 静音无画面提示
- 改法：render.js 的 drawHUD 加 muted 参数，静音时右上角画小喇叭 + 红斜杠 + “MUTE” 底 chip；main.js 的 M 键处理加飘字提示“静音 MUTE ON / 声音 MUTE OFF”。
- 实测：M 静音后 HUD 图标像素 黄=178 红=58，gain 0；再按 M 图标像素归零，gain 0.5。muted.png 截图已看过，图标和飘字都在。

### P2-3 冲击波自伤余量只有 2.3px（潜在）
- 改法：Wave 构造函数记 owner，resolveWaves 跳过 owner（生成点没动，还是身前 60px）；main.js 和 shots.js 两处生成点都传了 owner。
- 实测：波命中绮罗 44→16（掉 28），奥林 120→120 不自伤。

### 不做的
- P2-6 构图偏空：第2轮评审已认可跳过，没动 GROUND_Y、没放大画面。

## 我方独立验证数字（v3，远端 HEAD 4f07cbfb）

- main.ts 跑两次：dossier 字节相同，506,269 B，sha256 669f0ce2ea46ccbcb4e529aebf33ee478c2bee042a063a286196834df8f04dd3。
- 原版实机试玩 ember-playtest.mjs：7/7 通过，零控制台报错。
- v3 专测 ember-verify-v3.mjs：12 项里 11 项一次通过；d2 一项第一次重跑没过，定点复核 3/3 通过（见上，测试轮询窗口问题，不是游戏 bug）。
- 4 张截图亲眼看过：1-cover（绮罗近身攻击，计时 37）、2-title（EMBER CLASH，无 M 尖刺）、3-special（波在绮罗身下跃过）、4-finish（绮罗 2:0 获胜，奥林横躺折线手脚）。4 张 1280×800，69,857 / 111,801 / 71,195 / 74,370 字节，都 ≤256 KiB。
- transcripts 包已重打：3 个会话（v1 建造 + v2 修复 + v3 修复），564,004 B，sha256 1fc843b8ff0ae793e413591fe3dc1fc86e2197c76b41bfe7e167fd4b22cf4aa0。
- 工具包检查（本地 level 63 kit，加新 transcripts 包）：**14 过 0 败**，thinking_reproduces 99.5% authored（1469/1476），0.1% unwritten（2/1472），thinking_priced 3 条 usage 记录；其余 6 跳过、5 项 at submission（仓库公开、owner、创建于开赛后、commit 已推、duplicate_snapshot 由站点判）。
- 注意：本地 kit 是 level 63，站点当前是 level 69。请你从赏金页重下当前 level 69 kit，在远端 HEAD 4f07cbfb 上复跑检查（不带 transcripts 时 15 个 skip 是工具在没有会话包时的设计行为，不是失败），并把你跑出的数字写进评审。

## 请你做的事

1. 用 Chrome CDP 真键盘实测上面每一项（P/M 键也要实测），不要只看代码。
2. 从赏金页重下当前 kit，跑 14 项检查，写出你复核到的数字。
3. 有任何一项没验出来（没验、没实测、跑不了），先说为什么、修好你自己的工具缺口（测试脚本、kit 下载），再报每一项的结果，不要留“没验”过关。
4. 结论格式：verdict（CAN SUBMIT 还是 NOT SUBMITTABLE）+ 全部 P0/P1/P2 逐条（位置、现象、复现方法、建议改法）+ 五条标准打分。
5. 只评审，不写代码，不改仓库，不提交。
