# 项目推送文档

## 项目信息

| 字段 | 值 |
|------|-----|
| 项目名称 | AI小说创作助手 |
| 本地路径 | `E:\文档\ai code\ai-novel-writer` |
| GitHub 仓库 | `https://github.com/word2077/ai-novel-writer` |
| 仓库 Owner | word2077 |
| 默认分支 | master |
| 远程名 | origin |
| CI/CD | 无 |

## 版本信息

| 字段 | 值 |
|------|-----|
| 当前版本 | V1.1 (M1~M6 + Bug修复) |
| 最新 Release | `release/AI小说创作助手 Setup 1.1.0.exe` |
| 开发环境 | Windows, Node.js v24.15.0, npm 11.12.1 |

## 仓库简介 (GitHub Description)

> AI 原生长篇小说创作工具 V1.0 — 世界观构建、主线/支线故事骨架、AI续写润色、一致性检查、自动分卷、多格式导出(EPUB/DOCX/TXT)、Electron桌面应用、写作统计

## 推送工作流

每次完成功能开发后，按以下步骤推送：

```bash
cd "E:/文档/ai code/ai-novel-writer"

# 1. 查看变更
git status
git diff --stat

# 2. 暂存所有变更
git add -A

# 3. 提交（格式：类型: 简短描述）
git commit -m "feat: xxx功能完成" -m "具体说明"
# 或 fix: / refactor: / docs: / chore:

# 4. 推送
git push
```

## Git 用户信息

当前仓库已配置：
```
git config user.email "junli@ai-novel-writer.dev"
git config user.name "Jun Li"
```

## 注意事项

- API 密钥存储在浏览器 IndexedDB 中，不在源码文件内，无需担心泄露
- `.gitignore` 已排除：`node_modules/`、`dist/`、`test-screenshots/`、`*.local`、`.DS_Store`
- `tsconfig.tsbuildinfo` 已加入 `.gitignore`（编译产物）
- 大型二进制文件不要提交
- 每次推送前运行 `npx tsc --noEmit` 确保无类型错误

---

## 本次更新 (2026-05-21, V1.1 — Bug修复与优化)

### 修复
1. **Electron 白屏** — `vite.config.ts` 添加 `base: './'`，修复 file:// 协议下资源路径
2. **AI 分卷章节无法选中** — `RightPanel.tsx` `handleApplyPlan` 修复：
   - 确认应用后自动创建大纲节点 + 链接章节
   - 目录树即时刷新显示新章节
   - 自动打开第一章进入编辑器
3. **组件硬编码颜色收尾** — OutlineTree、MemoryPanel、WritingEditor 等组件主题变量补全

### 提交信息模板

```
fix: V1.1 — Electron白屏修复 + AI分卷章节链接 + 主题变量补全

- vite.config.ts base: './' (修复 Electron 白屏)
- RightPanel handleApplyPlan 创建大纲节点并链接章节
- 确认应用后自动打开第一章
- 组件主题变量补全 (OutlineTree/MemoryPanel/WritingEditor)
```

---

## 本次更新 (2026-05-20, M6 — 导出与桌面化)

### Phase 1: 导出服务
1. **新增依赖** — `docx`, `jszip`, `file-saver`, `@types/file-saver`
2. **导出服务** — `src/services/export/` 目录（types, index, epub, docx, txt）
   - EPUB: JSZip 构建完整 EPUB 2.0 结构（封面/目录/章节/世界观附录）
   - DOCX: docx 包生成 Word 文档（封面/目录/章节/附录 + HTML→Paragraph 转换）
   - TXT: UTF-8 BOM 纯文本（章节分隔 + 可选附录）
   - JSON: 完整项目数据快照
3. **ExportDialog** — 导出格式选择 + 选项（封面/世界观/标题页）+ 作者署名
4. **RightPanel** — TOC tab 添加「📥 导出」按钮

### Phase 2: Electron 集成
1. **新增依赖** — `electron`, `electron-builder`, `tsx`, `concurrently`, `wait-on`
2. **electron/main.ts** — 主进程（BrowserWindow, IPC handler, 备份定时器）
3. **electron/preload.ts** — contextBridge 暴露 `window.electronAPI`
4. **HashRouter 切换** — `src/main.tsx` BrowserRouter → HashRouter（兼容 file://）
5. **package.json** — main/scripts/build 配置（NSIS Windows 安装包）
6. **类型声明** — `vite-env.d.ts` 添加 ElectronAPI 接口

### Phase 3: 本地文件持久化
1. **fileStorage.ts** — ProjectSnapshot 快照 + 文件夹读写 + IndexedDB 恢复
2. **ProjectList.tsx** — Electron 模式显示「📂 打开本地项目」按钮

### Phase 4: 自动备份
1. **GlobalSettings** — 新增 `backupEnabled`, `backupInterval`, `backupFolder`
2. **SettingsModal** — Electron 模式显示备份配置区（开关/间隔/文件夹）
3. **settingsStore** — 备份字段默认值 + 持久化
4. **Workspace.tsx** — 监听 `backup:trigger` 事件，自动保存项目快照

### 提交信息模板

```
feat: M6 导出与桌面化

- EPUB/DOCX/TXT/JSON 多格式导出 (jszip + docx + file-saver)
- Electron 桌面应用集成 (main + preload + electron-builder)
- HashRouter 切换 (兼容 file:// 协议)
- 本地文件持久化 (ProjectSnapshot 快照 + 文件夹读写)
- 自动备份 (定时保存项目数据)
- 新增依赖: electron, docx, jszip, file-saver, tsx, concurrently, wait-on
```

---

## 本次更新 (2026-05-20, M5.1 — UI主题重构)

### 设计方向
**"Literary Bronze"** — 暗夜模式采用铜金文字 + 暗黑背景（灵感来自古代手抄本和青铜工艺），日间模式采用温暖的文学风白色主题。DFII 评分 11/15。

### 变更
1. **index.css** — 全面重写 CSS 变量
   - 暗夜: `--text-primary: #E8D5A3` (暖金), `--text-secondary: #C4A265` (铜), `--accent: #D4A843` (亮金), `--bg-app: #0A0A0C` (暗黑)
   - 日间: `--bg-app: #FAF9F6` (文学白), `--text-primary: #1A1815` (暖深灰), `--accent: #B8891E` (黄金)
2. **全组件硬编码颜色替换** — `text-gray-*`/`bg-gray-*`/`text-indigo-*`/`border-indigo-*`/`accent-indigo-*` → `var(--*)`
   - 涉及文件 (12个): AIPanelV2.tsx, AIPanel.tsx, WritingEditor.tsx, ProjectWizard.tsx, MemoryPanel.tsx, OutlineTree.tsx, RightPanel.tsx, LeftSidebar.tsx, ProjectList.tsx, ProjectCreate.tsx, SettingsModal.tsx, WorldviewCard.tsx, StatsPanel.tsx
3. **body 字体系列** — 添加 `Noto Serif SC`, `Source Han Serif SC` (衬线备用)
4. **编辑器文字颜色** — `.tiptap { color: var(--text-primary) }`
5. **进度条颜色修复** — `accent-indigo-500` → `accent-[var(--accent)]`

### 提交信息模板

```
style(M5.1): UI主题重构 — Literary Bronze

- 暗夜: 铜金文字 (#E8D5A3) + 暗黑背景 (#0A0A0C)
- 日间: 文学白 (#FAF9F6) + 暖灰文字
- accent: indigo → gold (#D4A843)
- 全组件 CSS 变量替换 (13个文件)
- 进度条 accent-color 修复
```

---

## 本次更新 (2026-05-19, 配置维护)

### 变更
1. **.gitignore** — 添加 `tsconfig.tsbuildinfo` 排除编译产物
2. **README.md** — 版本状态同步：M5 进行中 → M5 已完成
3. **PUSH.md** — tsconfig.tsbuildinfo 说明更新

### 提交信息模板

```
chore: 配置文件维护
- .gitignore 添加 tsconfig.tsbuildinfo
- README.md 版本状态同步 M5 已完成
```

---

## 本次更新 (2026-05-18, M5)

### 新增功能
1. **文本选区编辑** — 编辑器选中文字后 AI 精准处理，替换选区
2. **AI 一致性检查** — 生成文本与世界观自动比对，高亮矛盾点
3. **灵感建议** — 情节僵局时 AI 给出 3 条发展建议
4. **拖拽排序** — OutlineTree + ChapterList 拖拽重排（@dnd-kit）
5. **写作统计面板** — 总字数、日均、完成率、趋势折线图（Recharts）

### 新增文件
- `src/services/consistency.ts` — AI 一致性检查服务
- `src/stores/statsStore.ts` — 每日写作统计状态
- `src/components/stats/StatsPanel.tsx` — 统计面板

### 新增依赖
- `@dnd-kit/core`、`@dnd-kit/sortable`、`@dnd-kit/utilities` — 拖拽排序
- `recharts` — 图表库

### 主要修改
- `WritingEditor.tsx` — forwardRef, useImperativeHandle 暴露选区操作
- `AIPanelV2.tsx` — 选区感知、一致性检查、灵感建议
- `OutlineTree.tsx` — @dnd-kit 拖拽重排
- `Workspace.tsx` — editorRef 传递、stats 初始化
- `RightPanel.tsx` — 新增统计 Tab、编辑器回调透传
- `projectStore.ts` — 新增 updateChapterStatus
- `db.ts` — v5→v6 迁移，新增 dailyStats 表

### 提交信息模板

```
feat: M5 写作增强完成

- 文本选区编辑：选中文字精准处理，替换选区
- AI一致性检查：生成文本与世界观自动比对
- 灵感建议：情节发展3条建议
- 拖拽排序：OutlineTree + ChapterList (@dnd-kit)
- 写作统计：总字数/日均/完成率/趋势图 (Recharts)
- 新增 consistency.ts, statsStore, StatsPanel
- 新增依赖 @dnd-kit, recharts
- DB 版本升级 v5→v6 (dailyStats)
```

## 常用命令

```bash
npm run dev              # 开发服务器 → localhost:5173
npm run build            # 生产构建 → dist/
npx tsc --noEmit         # TypeScript 类型检查
```
