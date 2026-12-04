# ChalkLee 插件

个人维护的 [ChalkLee](https://github.com/seven0x16/chalklee) 插件集合。插件运行在 ChalkLee 插件中心，只用 HTML、CSS 和 JS，不需要构建，也不联网。

## 下载与安装

| 插件 | 用途 | 安装包 |
|---|---|---|
| 备忘录 | 随手记备忘，按日期整理，可置顶和完成 | [minglimath.memo-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.memo-1.0.0.chalkleeplugin) |
| 学期周历 | 教学周、单双周、假期调休和考试周 | [minglimath.semester-calendar-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.semester-calendar-1.0.0.chalkleeplugin) |
| 班级管理 | 课程报名状态与作业完成情况 | [minglimath.class-manager-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.class-manager-1.0.0.chalkleeplugin) |
| Markdown 转 Word | 粘贴 Markdown，复制成 Word 可用的富文本 | [minglimath.md2edu-1.0.0.chalkleeplugin](https://github.com/minglimath/ChalkLee-plugins/raw/main/dist/minglimath.md2edu-1.0.0.chalkleeplugin) |

1. 点上面的链接下载 `.chalkleeplugin` 文件。不要用页面上的“Code → Download ZIP”，那是源码，不能直接安装。
2. 打开 ChalkLee，进入插件中心，把文件拖进去，或点“导入插件”选择文件。
3. 看过名称和权限后点“安装”。

四个插件都不申请权限。删除插件后，保存的数据会保留，重新安装时恢复。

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

## 开发

插件只用 HTML、CSS 和 JS，没有构建步骤。校验和打包使用 ChalkLee 主仓库的脚本：

```bash
npm run plugin -- check path/to/memo
npm run plugin -- pack path/to/memo dist/minglimath.memo-1.0.0.chalkleeplugin
```

接口和权限以 ChalkLee 的 [插件文档](https://github.com/seven0x16/chalklee/blob/main/docs/plugin-api.md) 为准。

## 许可证

MIT。部分界面和交互参考了 ChalkLee 内置的待办与日历插件，原版权声明见 [NOTICE](NOTICE)。
