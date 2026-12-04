# ChalkLee 插件

个人维护的 [ChalkLee](https://github.com/seven0x16/chalklee) 插件集合。插件运行在 ChalkLee 插件中心，只用 HTML、CSS 和 JS，不需要构建，也不联网。

## 下载与安装

| 插件 | 用途 | 安装包 |
|---|---|---|
| 备忘录 | 随手记备忘，按日期整理，可置顶和完成 | [minglimath.memo-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.memo-1.0.0.chalkleeplugin) |
| 学期周历 | 教学周、单双周、假期调休和考试周 | [minglimath.semester-calendar-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.semester-calendar-1.0.0.chalkleeplugin) |
| 班级管理 | 课程报名状态与作业完成情况 | [minglimath.class-manager-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.class-manager-1.0.0.chalkleeplugin) |
| Markdown 转 Word | 粘贴 Markdown，复制成 Word 可用的富文本 | [minglimath.md2edu-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.md2edu-1.0.0.chalkleeplugin) |
| 素材库 | 话术、妙招、灵感、资料清单，四库共用一套搜索和收藏 | [minglimath.library-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.library-1.0.0.chalkleeplugin) |
| AI 提示词 | 116 条按场景分好的提示词，搜到就复制 | [minglimath.prompts-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.prompts-1.0.0.chalkleeplugin) |

1. 点上面的链接下载 `.chalkleeplugin` 文件。不要用页面上的“Code → Download ZIP”，那是源码，不能直接安装。
2. 打开 ChalkLee，进入插件中心，把文件拖进去，或点“导入插件”选择文件。
3. 看过名称和权限后点“安装”。

六个插件都不申请权限。删除插件后，保存的数据会保留，重新安装时恢复。

## 插件说明

### 备忘录

- 新建时自动填入当前时间，也可以手动改。
- 按日期倒序分组，支持置顶、完成和删除撤销。
- 数据键：`memos`。

### 学期周历

- 月历中显示教学周次和单双周。
- 设置学期开始、结束日期，标记假期、调休和考试周。
- 考试周在月历中高亮。
- 数据键：`semester`。

### 班级管理

- “报名”页：按课程管理学生，记录已通知、已回复、已确定、已缴费和金额；支持筛选、统计和导出 CSV。
- “作业”页：按讲次给学生打勾，显示完成率，可只看未完成、导出未完成名单。
- 两个页签共用同一份课程和学生名单。
- 数据键：`classes`。

### Markdown 转 Word

- 把 AI 给的 Markdown 粘进来，左边原文、右边预览，复制出去就是 Word 里的样子。
- 公式转成 MathML，粘到 Word 后是可以再编辑的公式，不是图片；个别转不了的公式会保留 LaTeX 原文。
- “保留结构”决定标题、列表、表格是否按 Word 样式排；“公式留 LaTeX”可以关掉 MathML 转换。
- 默认粘贴即复制，也可以按 Ctrl + Enter 或点“复制”。
- 数据键：`draft`（草稿）、`settings`（选项）。
- 不依赖任何第三方库：Markdown 渲染和 LaTeX 转 MathML 都在 `render.js` 里，插件不联网也能用。

### 素材库

由原来的四份单页工具合并而成，一套列表逻辑跑四个库，顶部切库：

| 库 | 用来记什么 | 数据键 |
|---|---|---|
| 话术 | 家长沟通的现成说法，带场景和标签 | `library` → `scripts` |
| 妙招 | 生活里的省事办法，带场景和标签 | `library` → `tips` |
| 灵感 | 随时记下的闪光点，只有标题和内容 | `library` → `ideas` |
| 严选 | 资料清单，一条可以挂多个链接 | `library` → `materials` |

- 搜索、分类、标签、收藏、排序、复制计数四个库共用；复制会自动累计「用过几次」。
- 支持 Markdown 导入（`## 标题` 分行）、复制成 Markdown、存成 `.txt`。
- 删除有撤销，误删可以点提示条上的「撤销」找回来。
- 数据和设置都存 `chalklee.storage`，删插件不丢。

### AI 提示词

- 116 条提示词，分 9 个场景（AI方法 / AI工作 / AI学习 / AI内容 / AI营销 / …）。
- 搜索、按场景筛、展开正文、一键复制；只读，不写本地数据。
- 说明：原始文件里有 79 条正文只留下了开头（源文件本身就被截断了），插件照原样保留并标出「原文件里这条只留下了开头」，这 79 条需要回到源文件补齐后再重新生成 `data.js`。

## 开发

插件只用 HTML、CSS 和 JS，没有构建步骤。校验和打包使用 ChalkLee 主仓库的脚本：

```bash
npm run plugin -- check path/to/memo
npm run plugin -- pack path/to/memo dist/minglimath.memo-1.0.0.chalkleeplugin
```

接口和权限以 ChalkLee 的 [插件文档](https://github.com/seven0x16/chalklee/blob/main/docs/plugin-api.md) 为准。

## 许可证

MIT。部分界面和交互参考了 ChalkLee 内置的待办与日历插件，原版权声明见 [NOTICE](NOTICE)。

素材库由作者原来的四个单页工具（教务话术库 / 生活妙招库 / 灵犀灵感库 / 学霸严选）合并重写，提示词合集同样来自作者自己的单页工具；两者原先依赖的 Vue、Tailwind、daisyUI 都没有带进来，插件里是手写的 HTML/CSS/JS。
