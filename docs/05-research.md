# 05　首批曲单盘点与制谱实例

[返回总览](../README.md)　·　[资产获取](03-assets.md)　·　[制谱规则](04-callbook.md)

核对日期为 **2026-12-17**。以下是选曲和制谱的来源记录。只对网页文字、曲序、作者说明和可见的资料简介作判断，未逐帧观看教学或演出，也没有校过任何真实录音的毫秒点。

## P0 的边界

先列所有已公开游戏曲目，分批补全。第一版把「演唱会登场」落实为有证据表明已在世界计划官方线下公演中实际演唱，允许现场剪辑或可辨认的串烧子曲。场前 BGM、纯器乐、预告和未举行的节目单不能单独升级 P0。未匹配到游戏作品的节目保留原位待核。

- **首批**按 COLORFUL LIVE 正片建索引，逐步补同届其他城市、日期与替换曲。能找到[SEGA 1st 末场报告](https://www.sega.jp/topics/detail/220204_3/)等同场资料时，对照发行页核对歌手与安可。发行页只覆盖收录的演出。
- **扩展**收录[感谢祭的演唱部分](https://pjsekai.sega.jp/6thanniversarythanksfestival/stage/index.html)、[Unit Fan Meeting 的短 Live](https://pjsekai.sega.jp/unitfanmeeting/unit02/index.html)及其他官方有演唱的节目。[Sekai Symphony](https://wmg.jp/sekai-symphony/discography/29627)区分纯管弦和有人声的场次。现场短版可以证明登场，练习资产仍须全曲。
- **另设来源类型**记录 Virtual Live、Connect Live、原术曲其他企划的演出。先不计入 P0，防止游戏剧情配套活动把书下曲全部提前。将参与排序的活动类型做成可配置项。
- **同档排序**先看已核的不同届次数，再看最近一次出演、素材齐备程度和稳定 ID。找不到资源的 P0 保留在待补队列，先做同档下一首，避免卡住后续曲目。非演出档按书下分类、资源齐备度和游戏收录日期排。

## 可复核的首批工作量

以下只计日本哥伦比亚发行页**正片有编号的歌曲，含安可**。点击届次可查原始曲序。

| 来源 | 本次覆盖 | 条目 | 届内不同标题 | 跨届累计不同标题 |
| --- | --- | ---: | ---: | ---: |
| [1st · Link](https://columbia.jp/prod-info/COXA-1296/) | 末场 | 24 | 24 | 24 |
| [2nd · Will](https://columbia.jp/prod-info/COXA-1311/) | 东京末场 | 23 | 23 | 40 |
| [3rd · Evolve](https://columbia.jp/prod-info/COXA-1354-6/) | 昼、夜两份 | 48 | 34 | 62 |
| [4th · Unison](https://columbia.jp/projectsekai/COXA-1376.html) | 东京最终日昼、夜 | 48 | 34 | 84 |
| [5th · Frontier](https://columbia.jp/prod-info/COXA-1405-06/) | 东京最终日昼、夜 | 48 | 34 | 107 |
| 合计 | 8 份 | **191** | — | **107** |

**复算方法。** 每份核对编号连续，去除编号与标题外层书名括号，排除评论音轨、花絮、转播和其他机位。以 NFKC、转小写、去空白后的标题作临时去重键，先在届内去重，再计每个键出现的届数。保留原始 191 条节目关联。结果为 70 个标题出现一届，32 个出现两届，5 个出现三届，共 **37 个跨届标题**。同名异曲和同曲异名仍要用作者、游戏 ID 和阵容消歧，107 仅供估算，不能当作历届全部曲目或最终制谱数。

| 最先检查的跨届标题 | 出演位置，数字为正片原编号 |
| --- | --- |
| シネマ | 1st #06、2nd #05、5th 夜 #16 |
| テレキャスタービーボーイ | 1st #15、2nd #12、4th 昼 #04 |
| ヒバナ -Reloaded- | 1st #19、2nd #20、4th 夜 #09 |
| モア！ジャンプ！モア！ | 2nd #03、3rd 夜 #07、5th 昼 #12 |
| にっこり^^調査隊のテーマ | 2nd #13、3rd 昼 #04、5th 昼 #16 |

**两条数据验收。** [5th 日程](https://pjsekai.sega.jp/colorfullive/5th-frontier/schedule-and-ticket.html)与上表发行页对应，2026-01-25 东京的《春嵐》昼场 #02、夜场 #06，点击两处都应进入同一作品并分别返回原行。

2026-12-29 补核的 [6th 神户曲单](../source/catalog-notes.md#colorful-live-6th--crossing)单独统计。12 月 27 日《オペラ！スペースオペラ！》在昼场 A 为 #01，在夜场 B 为 #19，均关联 `pjsk-450`。按[官方日程](https://pjsekai.sega.jp/colorfullive/6th-crossing/schedule-and-ticket.html)，横滨为昼 B 夜 A，尚未计入出演。

## 用真实歌曲演练判断

### 《アイムマイン》　明示回应词，不预填毫秒

[作者署名与声部](https://halyosy.com/info/202310052270.html)能确认 VS 六人和书下属性。[halyosy 访谈](https://corocoro-news.jp/news/379719/)给出英文题名 I’m Mine，并说明特意将 Hz、Ω 等词设计成可供回应的内容。[4th 现场报道](https://www.4gamer.net/games/476/G047609/20250127045/)可补充开场氛围。3rd 两份曲单均为安可 #23，4th 两份均为开场 #01。

| 字段 | 现可登记 | 留给试制 |
| --- | --- | --- |
| 身份 | P0、书下、VS，四个节目入口 | 区服游戏 ID、目标录音和完整性 |
| 内容 | 回应候选，词锚点为 Hz、Ω，依据为作者说明 | 每次出现是否参与、实际读音起止与拍位 |
| 资产 | [作者下载页](https://halyosy.com/downloads)列有伴奏和部分导唱资料 | 不把伴奏当人声全曲。核实匹配歌词、封面与使用条件 |
| 决策 | 先建档，优先核这两处 | 取得目标全曲后再落时间，未听过的部分不补通用 Call |

[官方 Call 入门讲座](https://www.youtube.com/watch?v=iOFCa8N7eZY)和[4th 官方活动页](https://pjsekai.sega.jp/colorfullive/4th-unison/index.html)是优先复查入口。需要逐段记下实际说了什么及时间码，简介本身不能证明任何一个落点。

### 《アイドル新鋭隊》　两个版本连要喊的人名都会变

[SEGA 末场曲单](https://www.sega.jp/topics/detail/220204_3/)将其列在 1st #03。[Mitchie M 的创作说明](https://mitchie-m.com/blog/information/newly-edgy-idols-mv/)和[后续卡拉 OK 说明](https://mitchie-m.com/blog/information/newly-edgy-idols-karaoke-dam/)都指出不同演唱版本会换掉 Call 中的名字。两篇同一作者只计一组依据。[民间曲谱](https://yuicom-callbook.hatenablog.com/entry/newly-edgy-idols)可用来找段落，作者说明其依据为录音转写。先复用拍型候选，按目标版逐个核人名和实际入口，再查是否由观众接声。

### 《にっこり^^調査隊のテーマ》　验证全曲、版本与歌词

[发行页 BRMM-10624](https://bushiroad-music.com/musics/brmm-10624/)将人声版列为第 2 轨，第 4 轨是伴奏，CD 封面另绘。[SEGA 公告转载](https://www.4gamer.net/games/476/G047609/20240315058/)明确[官方 2DMV](https://www.youtube.com/watch?v=FvnoqCn6YOY)为 WxS × 初音ミク 的完整 SEKAI 版。先对照[同曲歌词条目](https://www.uta-net.com/song/336801/)和实际演唱检查重复对白。对白有问有答也可能已由角色唱完。保留三个演出入口，只有核过音轨偏移后才能共用一版谱。

### 《混沌ブギ》　跨企划只迁移候选

5th 昼 #05、夜 #03。[Magical Mirai 2024 观众整理](https://note.com/tunadayo/n/nd09b6eedfb80)与[5th 观众记录](https://note.com/sunny__32_/n/nbdcb3b21d64f)都提到末段 Get Down 收声后的空隙，其他位置处理有差异。优先复听这一小段，不能将两种编排的观察当作两份同版证据。[WxS 专辑预售页](https://bushiroad-store.com/collections/pj_sekai/products/2000330572879)列明 2027-04-07 发售，不能凭预售确认当前已有可用源，也不能排除其他已发布渠道。

### 《モア！ジャンプ！モア！》与特殊应援　分清个人偏好

[5th 观众笔记](https://note.com/sunny__32_/n/nbdcb3b21d64f)分别写到前奏拍手、B 段 O-ing 和作者自己也称较少见的三声回应。前两项可优先回听，后一项保留为待核。不要把整份个人记录打包视为标准。

「Miku Miku Beam」对应 [SAWTOWNE 原作《M@GICAL☆CURE! LOVE ♥ SHOT!》](https://www.youtube.com/watch?v=LaEgpNBt-bQ)，[日服追加公告](https://www.4gamer.net/games/476/G047609/20250701047/)可核收录。此处仅确认标题、别名和收录关系。当前资料不足以证明恋口上是世界计划现场通行做法，按[特殊层规则](04-callbook.md)处理。
