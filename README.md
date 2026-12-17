# PJSK CALL ｜ 世界计划应援本

**Demo v0.3 · 2026-12-17**　107 首曲目，COLORFUL LIVE 5 届 8 场，1 首可练。默认打开 halyosy 的《アイムマイン》。[本站维护说明](docs/07-maintenance.md) · [单曲初制和复核](docs/06-demo.md)

[在线练习](https://old.ichika.cc/SekaiCaller/) · [GitHub Pages 发布记录](https://github.com/ichika99/SekaiCaller/actions/workflows/pages.yml)

## 换电脑开发

准备 Git 和 Node.js 22 或更高版本，建议使用 Node.js 24。日常开发和数据校验无需安装额外依赖。

```sh
git clone https://github.com/ichika99/SekaiCaller.git
cd SekaiCaller
npm test
npm start
```

打开 [本地站点](http://127.0.0.1:4173/)。已有工作副本可先用 `git pull --ff-only` 同步。修改 `source/` 下的 JSON 或歌词后运行 `npm test`，刷新页面即可。前端源码可直接修改后刷新。

**克隆后即可跟练。** 仓库包含《アイムマイン》全曲、封面、歌词和谱面。运行 `npm start` 后可直接播放，使用 `npm run offline` 可生成含全曲的离线版。文件名、时长与校验值见 [站点配置](source/site.json)。素材管理、浏览器回归测试和部署详见 [维护说明](docs/07-maintenance.md)，协作制谱请先读 [项目约定](AGENTS.md)。

[Call 本](docs/demo-desktop.png) · [手机副歌](docs/demo-mobile.png) · [曲库列表](docs/demo-catalog.png) · [封面网格](docs/demo-grid.png) · [演唱会](docs/demo-live.png) · [应援教学](docs/demo-guide.png)

![桌面版练习页](docs/demo-desktop.png)

## 开始使用

离线包解压后打开 `index.html`。从源码运行时，生成数据后也可以直接打开根目录的 [index.html](index.html)。

- 曲库支持中英文、日文、别名及创作者检索。右上角切换列表或网格，书本图标表示已有谱面。
- 演唱会按届次和场次选择。点场次查看曲单，点练习页曲名旁的场次或序号返回原行。
- 点歌词定位，点应援标记提前约两拍进入。右侧细线标示持续动作。播放器可调音量、速度、分段循环，设置中可切换谱面版本、字号与时间偏移。
- 应援教学含图例、跟拍示例和现场礼仪。顶栏地球图标切换简体中文和英语。原题、歌词、喊词保持原文。

## 开发与交付

| 命令 | 输出 |
| --- | --- |
| `npm start` | 重建数据并启动本地服务器。修改 JSON 或 LRC 后重新构建，再刷新页面 |
| `npm test` | 生成静态站并检查来源记录、曲目、封面、场次、谱面、发布清单和全曲哈希 |
| `npm run build` | 生成 `dist/` 静态站，默认包含配置中登记的全曲 |
| `npm run offline` | 检查配置中的全曲是否齐全，并生成含音频的 `offline/` 目录 |

[站点配置](source/site.json) · [曲目与曲单](source/catalog.json) · [曲目参考记录](source/tracks/im-mine/references.json) · [GitHub 与资产管理](docs/07-maintenance.md)

**发布到 GitHub Pages**　推送到 `main` 后，GitHub Actions 自动运行 `npm test`，通过后发布 `dist/`。也可从 [Publish static site](https://github.com/ichika99/SekaiCaller/actions/workflows/pages.yml) 选择 `Run workflow`，手动发布 `main`。校验失败时保留上一次成功发布的站点。

正式练习音频随仓库同步。录像、临时素材和生成包不提交。曲谱初稿先按词曲制作，官方教学仅核对了部分公开预览，五处修订详见[修订单](source/tracks/im-mine/review.json)。

## 设计存档

以下为初版提案，保留选曲、参考和制作方法供查阅。当前实现见[维护说明](docs/07-maintenance.md)。

## 从哪里开始

| 要做的事 | 读这份文档 | 需要产出 |
| --- | --- | --- |
| 定页面、交互、图标与视觉 | [01　曲库、演唱会与播放器](docs/01-experience.md) | 三个页面、检索行为、移动端与异常状态 |
| 定前端和内容接口 | [02　架构与时间轴](docs/02-architecture.md) | 版本关系、同步算法、发布校验及[虚构时间轴样例](docs/examples/timeline.json) |
| 选版本、找资源、管权限 | [03　资产获取与管理](docs/03-assets.md) | 可溯源的全曲、配套歌词、游戏封面和可用范围 |
| 给一首歌制谱或复审 | [04　Call 本制作规范](docs/04-callbook.md) | 图例、证据判断、分段制作、质检与 [Agent 工单](docs/templates/track.md) |
| 选首批曲目、核实判断 | [05　曲单盘点与研究实例](docs/05-research.md) | 历届来源、工作量、选曲理由和真实争议案例 |

## 第一版的几个决定

- **收录分三档。** P0 已在世界计划演唱会登场，P1 其余游戏书下曲，P2 其他游戏收录曲。每首作品只占最高一档。先把曲单编完整，再逐首开通练习，缺资源也能按原顺序查到。
- **用全曲练。** 先核实对应区服的常规演唱阵容，再找同版完整录音及逐行匹配的歌词。只找到游戏剪辑时保留曲目资料。现场演过的版本、练习播放的版本和参考录像分别记录。
- **把动作放在歌词里。** 常见动作沿用固定图形，跟唱直接划出词段，间奏也有行。以术力口军 Call 为基础，保留安静段，特殊应援单独审核、默认关闭。
- **先证实，再花费。** 先查官方教学、作者说明和已有曲级资料。程序对拍、复用重复段，Agent 只处理差异和不确定处。只有可能改变结论的片段才升级到视频复核。
- **逐项决定能否公开。** 全曲播放、歌词展示、封面使用、资料交给模型分析分别记录。可查询的来源与可发布的资产分开管理。缺少使用依据时保留索引或提供本地配对。

初始口径采用日服已公开曲目作主索引，保留其他区服的独有收录与译名。P0 先从 COLORFUL LIVE 建档，扩展到其他官方线下演唱环节。游戏内 Virtual Live、Connect Live 和其他企划现场可作参考。这个边界、默认人声的判定方式及下文各项数值均是首版提案，可在试制后调整。

## 建议的验证顺序

日本哥伦比亚 [1st](https://columbia.jp/prod-info/COXA-1296/) 到 [5th](https://columbia.jp/prod-info/COXA-1405-06/) 的发行曲单共抽出 **191 条，按标题初筛 107 个候选**。这批数据只代表发行页记录的 8 份正片曲单。[统计口径与五届来源](docs/05-research.md)保留了复算方法。

1. **先走通一首。** 以《アイムマイン》验证跨届检索、作者明确设计的回应词、同版音词核验。若公开使用条件未齐，后续 demo 可先用原创测试素材跑同一流程。
2. **再找容易出错的歌。** 用《にっこり^^調査隊のテーマ》区分角色对白和观众回应，用《混沌ブギ》检查翻唱迁移。用 5th《春嵐》的昼夜场不同曲序验证返回位置。
3. **最后小批量。** 先完成 3～5 首对照样本，记录每首实际 token、需复看的秒数、人工改动和错拍情况，再决定怎样扩到跨届高频曲。

第一轮验收以手机为主。中英文名或别名能找到同一作品，场次跳转保留曲序，全曲播放和拖动后歌词、动作仍对齐。未经确认的口号、来源失效的音轨和无权展示的歌词均不能混入已发布练习。账号、评论、排行榜和在线编谱器留待验证核心流程后评估。
