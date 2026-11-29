# 格斗第 5 轮评审交接 — Ember Clash v6

## 本轮对象

- 仓库：https://github.com/ljy13392272268-wq/ember-clash-arena ，远端 main HEAD **f4464324948e0abf4b689fe7e4c63c063166e50e**（本地提交 be965b2，内容相同，commit 对象不同——评审以远端 HEAD 为准）
- 投稿主程序 main.ts 跑两次，dossier 两次字节完全相同：**512,436 B，sha256 de6f8a6c91f02f459e1a6b8b9563210b0d93779b02d7d8017c9e9d5ac53b8e7a**（v4 是 508,281 B e6ff2f14…，多了 4,155 B：代码改动 + 4 张截图重拍）
- 赏金：make.fun best-two-player-fighting-game-20261129-1200，$100；截止 2026-11-30 20:00 北京时间；盲轮 08:00 / 14:00
- 上轮结论（第 4 轮，2026-11-30 05:50）：CAN SUBMIT，无 P0，总分 8.7/10；第 3 轮 6 项全部复查通过

## 重要背景：v4 被判 run_completes 失败，v5 已修并已投稿

- v4（远端 fc47f96e）投稿后被拒：entry 01a22950-94a2-72d9-baa3-eec5a9fb05eb，HTTP 422，run_completes 失败——判分器以 uid 65534 跑 `node /bot/main.ts`，`/output` 是 root 拥有的挂载点，main.ts 对挂载点本身做了 `rmSync(outDir, {recursive:true})` → EACCES → exit 1。
- v5 修法（main.ts）：只删 outDir 里面的条目，outDir 缺失时才创建，永不对挂载点本身 rmSync。判分器模拟：旧版 exit 1 / 新版 exit 0。
- **v5 已投稿并通过**：entry 01a22957-b85d-7397-92bb-f90899cabdca，claim code AF-XW3QA-N1A0M-94J7R-NT0CT，各项检查全过，现处于盲轮 2（08:00）。本轮 v6 只改游戏画面与结算表现，main.ts 与 v5 完全相同。

## 第 4 轮的 5 条新问题，本轮已修（评审重点复核这 5 条）

### P1-1 空中 KO：胜者悬空飘过 K.O. 与胜利画面（已修）

- 旧问题：endRound 的 time 分支有落地循环，KO 分支没有；`fighter.update(..., false)` 对 win/ko 状态直接返回，roundEnd 期间不跑重力；KO 败者渲染时强制画在 GROUND_Y，胜者按实际 f.y 画——胜者若在空中 KO 对手，就会悬在半空直到胜利画面结束。
- 改法（main.js endRound + update）：
  - endRound 不再一帧瞬移落地：time 分支和 draw 分支的落地循环都删了；结算开始时，任何 y < GROUND_Y 的人给 `vy = Math.max(vy, 600)`（向下初速）。
  - update() 的 roundEnd 分支：在调 `fighter.update(..., false)` 之前先跑重力沉降循环（`vy += GRAVITY*dt; y += vy*dt`，到 GROUND_Y 吸附），胜者保持 win 姿势下落。
  - 效果：空中 KO 后胜者约 0.2s 内自然落回地面，远在 2.6s 结算内；同时也修了 P2-2（见下）。

### P2-1 剑尖离头顶 / 火花差 16–25px（已修）

- 旧问题：airLight 拳尖止于脚底−14，剑尖止于脚底−2；判定 `|attacker.y − torsoY| ≤ 90` 允许脚底高于对手头顶仍命中；火花 hy 夹到头顶（def.y−150）。跳跃顶点命中时剑尖与火花差 16–25px。
- 改法（render.js drawArms airLight）：按高度加下劈量 `drop = onGround ? 0 : max(0, min(24, (GROUND_Y−150) − f.y − 5))`，`front.y = … + (−14 + drop) * phase`。−5 是补偿攻击前倾（lean 0.10 rad 会把剑尖再压下约 5px；不补偿的第一版实测剑尖超火花 9px）。贴近地面时 drop 为 0，剑不插地板。

### P2-2 时间到滞空者 1 帧瞬移 142px 落地（已修）

- 旧问题：main.js:134 一帧吸附，无过渡；评审当时标注“可接受”。
- 改法：与 P1-1 同一处——结算开始给向下初速 600，roundEnd 期间重力沉降，约 0.3s 内自然落地。

### P2-3 冲击波像地面火球，离奥林拳头 285px（已修）

- 旧问题：render.js:87-109，泪滴形高 58px，火焰尖只到 +36px；视觉上是一团贴地火球，与拳头之间空 285px。
- 改法（render.js drawWaves）：火焰尖 +36 → +80px，高度 58 → 约 40px，亮芯移到 `w.x + dir*45`，地面阴影移到火焰下方（`w.x + dir*25`，rx 70），加 3 条前向速度线。命中判定没动（`resolveWaves`：`|def.x − w.x| < halfW + 26`）；火焰变长后比命中判定早约 5 帧碰到对手——按评审当时的明确建议接受。
- 摆拍（shots.js special）：波 `w.update(0.5) → w.update(0.2)`（波在奥林拳前约 100px 处），绮罗 `a.reset(430,1) → a.reset(620,1)`，从波上方 116px 跳过。

### P2-4 封面奥林全身白闪（已修；评审的机理说法有误）

- 旧问题：`screenshots/1-cover-brawl.jpg` 里奥林躯干/手臂全白。
- 机理更正：flash 是二值的（`flashT > 0` → 全身 `#ffffff`，render.js:116,169,204,313,315），且摆拍模式只渲染一帧、无 update 循环（main.js：`stageShot(); render(); markReady();`），所以“等 0.1s、闪白衰到约 26%”不可能发生。
- 改法（shots.js brawl）：`b.flashT = 0.12 → 0`，并加注释说明二值闪白 + 单帧摆拍的原因。

## 我方独立验证数字（2026-11-30 06:4x 左右，v6 代码实测）

- main.ts 两次运行：dossier 字节相同，512,436 B，sha256 de6f8a6c…（见上）；dossier 内 4 张截图与仓库截图文件逐字节一致（sha256 全对）。
- 原版实机试玩 ember-playtest.mjs：**7/7 通过**，零控制台报错（标题就绪、回车开打、走近、轻击掉血 120→96、格挡减伤、打满一局回合结束、零报错）。
- v6 专测 ember-verify-v5.mjs（CDP 真键盘，脚本名沿用 v5，跑的是 v6 代码）：**13/13 通过**，零控制台报错：
  - a) 顶点空中轻击：脚底 y=460，火花 y=491，剑尖 y=490，差 −1px；下劈剑采样 11/13，旧水平剑路径 0/4。
  - b) 接近落地空中轻击：火花 y=615（在 565–630 预期区间内），剑尖 y=644 ≤ 650，不插地板。
  - c) 地面轻击打腾空对手仍打空：hp 不变。
  - d) 奥林顶点空中轻击：hp1 100→92。
  - e) 时间到胜者滞空：落地用时 295ms，结算第一帧 y1=460（仍在空中，随后自然下落）。
  - f) 时间到平局双方滞空：落地用时 275ms。
  - g) 地面 KO：y1=640。
  - i-1) 空中 KO 第一局：落地 147ms，结算第一帧 y1=496。
  - i-2) 空中 KO 第二局：落地 89ms，结算第一帧 y1=529。
  - i-3) 空中 KO 打满整场：matchEnd 时 y1=640，action=win。
  - h) 全程零报错。
- 截图已重拍并目视确认：封面 70,697 B（原 69,857）——奥林蓝色躯干/手臂可见，无白闪；special 71,641 B（原 71,195）——细长低掠火焰带速度线，在奥林伸出的拳前约 100px，绮罗从上方跳过；title 112,103 B、finish 74,363 B 的变化只是余烬随机数。dossier 由当前 screenshots/ 重建。

## transcripts 与投稿检查

- 本轮沿用 v5 包：**ember-clash-transcripts-v5.tar.gz，957,165 B，sha256 221974b23cabde4fa7c2def7eaa3a8cd504e2a3b62a342a363e5c814e6686e06**，含 5 个开赛后会话（多出的 1 个是 main.ts 修复会话），不含主会话。
- 本地 level 63 kit + v5 包检查（v6 提交 be965b2）：**14 通过 / 0 失败**，6 跳过，5 在提交时；作者分 **96.2%**（1479/1536；v6 的 56 行新代码不在 v5 包里，计为未写，仍远高于 30% 门槛；v5 时为 99.5%）。
- 注意：本地 kit 是 level 63，站点 kit 已到 level 72。请你像第 2、3、4 轮一样，从赏金页下载当前 kit 自己跑 14 项检查；我方 level 63 的 14/0 不能当作新 kit 的通过证明。**投稿前我方会把本轮会话也打进新包，用新 kit 真实复跑一次**（第 4 轮评审的未验证项“transcripts bundle 14/0/6”指的就是这个投稿前步骤，本轮同样在投稿前做，不在本轮评审里提前声称已做）。

## 评审要求

1. 用 Chrome CDP 真键盘亲自复现 P1-1、P2-1、P2-2、P2-3、P2-4（不要只读代码，也不要只用 ?shot 摆拍——摆拍复现不了空中轻击与结算下落），按新 HEAD 重跑这 5 条与 dossier 哈希后再下结论。
2. 第 3 轮的 6 项（时间到比例判胜、暂停中按 R、空中轻击机制、特殊截图、静音图标、冲击波不伤自己）与第 4 轮确认的 6 项如有条件也抽查复现。
3. 任何列出的项目都要自己实测过；凡是你没验的项，必须写明为什么没验、工具缺口是什么，并自己修好缺口（测试脚本、kit 下载）再报结果——不要留“没验 / 没实测 / 跑不了”。
4. 发现新问题按 P0 / P1 / P2 分级，每条给位置（文件 + 行号）、现象、复现方法、建议改法。
5. 最后给 verdict（CAN SUBMIT 还是 NOT SUBMITTABLE）+ 五条标准打分（完整、好玩、打击感、观感、结构）+ 加权总分。
6. 评审文件命名格式：2026-11-30-Ember-Clash-第5轮评审.md，完成后在回复里贴全文。
