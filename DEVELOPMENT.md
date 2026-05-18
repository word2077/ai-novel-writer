# AI小说创作助手 — 开发文档

> **版本**: v0.5 (M1~M4 完成)  
> **最后更新**: 2026-05-18  
> **开发环境**: Windows, Node.js v24.15.0, npm 11.12.1

---

## 1. 项目概述

一款基于 DeepSeek API 的 AI 原生小说创作工具。核心特性：

- **项目管理**: 本地 IndexedDB 存储，多项目支持
- **世界观构建**: 自定义分类（势力/种族/魔法体系等），AI 辅助生成
- **树状大纲**: 主线（主干）+ 支线（分支），卷→章→节→场景 四级层级
- **分级记忆系统**: L3 世界观 → L2 大纲/事件 → L1 摘要/历史检索 → L0 工作记忆
- **AI 创作**: 续写、润色、扩写、缩减四种模式，流式输出
- **智能目录**: 电子书式章节目录，点击跳转

### 设计文档

原始设计文档位于 `E:\文档\ai code\202605142216.md`。

---

## 2. 技术栈

| 层面 | 技术 | 版本 |
|------|------|------|
| 构建工具 | Vite | 6.x |
| 前端框架 | React | 18.x |
| 类型系统 | TypeScript | 5.6.x |
| 样式方案 | Tailwind CSS | 4.x (PostCSS) |
| 富文本编辑器 | TipTap (ProseMirror) | 2.x |
| 状态管理 | Zustand | 5.x |
| 本地存储 | IndexedDB (idb) | 8.x |
| 全文搜索 | Fuse.js | 7.x |
| 路由 | react-router-dom | 6.x |
| AI 接口 | DeepSeek API (fetch 直调) | chat/completions |

### 依赖清单

```json
{
  "dependencies": {
    "@tiptap/extension-placeholder": "^2.12.0",
    "@tiptap/react": "^2.12.0",
    "@tiptap/starter-kit": "^2.12.0",
    "fuse.js": "^7.3.0",
    "idb": "^8.0.2",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.28.0",
    "zustand": "^5.0.0"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4.1.0",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.5.0",
    "tailwindcss": "^4.1.0",
    "typescript": "~5.6.0",
    "vite": "^6.0.0"
  }
}
```

---

## 3. 开发环境

### 安装与运行

```bash
# 1. 进入项目目录
cd "E:\文档\ai code\ai-novel-writer"

# 2. 安装依赖（首次）
npm install

# 3. 启动开发服务器
npm run dev
# → http://localhost:5173/

# 4. 类型检查
npx tsc --noEmit

# 5. 生产构建
npm run build
# 输出到 dist/ 目录
```

### Node.js 位置

本机 Node.js 安装于 `D:\Node.js\node-v24.15.0-win-x64\`。如果 `npm` 命令不可用，需将以上路径添加到 PATH。

---

## 4. 项目结构

```
ai-novel-writer/
├── index.html                         # 入口HTML
├── package.json
├── tsconfig.json                      # TypeScript 配置
├── vite.config.ts                     # Vite 配置（含 @/ 别名）
├── postcss.config.js                  # PostCSS（Tailwind CSS v4 插件）
│
├── src/
│   ├── main.tsx                       # React 入口，BrowserRouter
│   ├── App.tsx                        # 路由定义
│   ├── index.css                      # Tailwind + 全局样式 + TipTap + 滚动条
│   ├── vite-env.d.ts                  # Vite 类型声明
│   │
│   ├── types/
│   │   └── index.ts                   # 所有 TypeScript 类型定义（Project, Chapter, WorldEntry, OutlineNode, 全局设置, 向导状态等）
│   │
│   ├── stores/                        # Zustand 状态管理
│   │   ├── projectStore.ts            # 项目、章节 CRUD 状态
│   │   ├── settingsStore.ts           # 全局设置（API Key, 模型, 默认参数）
│   │   ├── memoryStore.ts             # 世界观、摘要、关键事件状态
│   │   └── outlineStore.ts            # 大纲节点树状态
│   │
│   ├── services/                      # 服务层（无状态工具函数）
│   │   ├── db.ts                      # IndexedDB 封装（idb），所有表的 CRUD
│   │   ├── deepseek.ts                # DeepSeek API 流式调用（generateStream）
│   │   └── memory.ts                  # 记忆系统（摘要生成、事件提取、全文搜索、上下文组装）
│   │
│   ├── components/
│   │   ├── layout/                    # 布局组件
│   │   │   ├── Workspace.tsx          # ★ 主工作台布局（当前使用）
│   │   │   ├── LeftSidebar.tsx        # ★ 左栏：世界观/大纲 双Tab
│   │   │   ├── CenterEditor.tsx       # ☆ 中央编辑器容器
│   │   │   ├── RightPanel.tsx         # ★ 右栏：目录/AI创作/记忆 三Tab
│   │   │   ├── AppLayout.tsx          # ☠ 旧版布局（已废弃，保留参考）
│   │   │   ├── Sidebar.tsx            # ☠ 旧版侧边栏
│   │   │   └── ContextPanel.tsx       # ☠ 旧版右侧面板
│   │   │
│   │   ├── project/                   # 项目管理
│   │   │   ├── ProjectList.tsx        # 项目列表页（含全局设置按钮）
│   │   │   ├── ProjectCreate.tsx      # 创建项目表单（自由文本风格提示词）
│   │   │   └── ChapterList.tsx        # 章节列表（旧版用）
│   │   │
│   │   ├── wizard/
│   │   │   └── ProjectWizard.tsx      # ★ 项目设置向导（世界观Step1 + 故事线Step2）
│   │   │
│   │   ├── settings/
│   │   │   └── SettingsModal.tsx      # 全局设置弹窗（API Key, 模型, 默认参数）
│   │   │
│   │   ├── editor/
│   │   │   └── WritingEditor.tsx      # TipTap 编辑器（自动保存、AI文本插入）
│   │   │
│   │   ├── ai/
│   │   │   ├── AIPanelV2.tsx          # ★ 增强AI面板（续写/润色/扩写/缩减 + 摘要 + 规划）
│   │   │   └── AIPanel.tsx            # ☠ 旧版AI面板（已废弃）
│   │   │
│   │   ├── memory/
│   │   │   └── MemoryPanel.tsx        # 记忆浏览器（当前记忆/世界观/摘要事件 三Tab）
│   │   │
│   │   ├── worldview/
│   │   │   └── WorldviewCard.tsx      # 世界观条目卡片（内联编辑、属性模板）
│   │   │
│   │   └── outline/
│   │       └── OutlineTree.tsx        # 大纲树编辑器（右键菜单、章节关联）
```

★ = 当前活跃使用的核心文件  
☆ = 简单的包装组件  
☠ = 旧版组件，已被新布局替代，可安全删除

---

## 5. 路由设计

```
/                          → ProjectList         项目列表页
/project/:id/wizard        → ProjectWizard       设置向导（两步：世界观 + 故事线）
/project/:id               → Workspace           写作主工作台
```

### 用户流程

```
首页（项目列表）
  │
  ├→ ⚙️ 设置 → SettingsModal（全局 API Key）
  │
  ├→ 创建项目 → ProjectCreate（书名/作者/风格提示词）
  │    └→ 自动跳转 /project/:id/wizard
  │         ├→ Step1: 构建世界观（一句话简介 → AI生成/手动 → 自定义分类）
  │         └→ Step2: 规划故事线（AI推荐/手动 → 主线+支线树）
  │              └→ 完成 → 跳转 /project/:id 写作台
  │
  └→ 点击已有项目 → 直接进入写作台
```

---

## 6. 数据层（IndexedDB）

数据库名: `ai-novel-writer`  
当前版本: **4**

### 表结构

| 表名 | KeyPath | 索引 | 用途 |
|------|---------|------|------|
| `projects` | `id` | - | 项目信息 |
| `chapters` | `id` | `projectId`, `order` | 章节正文 |
| `worldview` | `id` | `projectId`, `type` | 世界观条目 |
| `summaries` | `id` | `projectId`, `chapterId` | 章节摘要 |
| `keyEvents` | `id` | `projectId` | 关键事件 |
| `outline` | `id` | `projectId`, `parentId` | 大纲节点 |
| `settings` | `id` | - | 全局设置（单条，key='global'） |

### 版本迁移历史

```
v1: projects, chapters
v2: +worldview, +summaries, +keyEvents
v3: +outline
v4: +settings (全局)
```

### 核心类型定义

#### Project
```ts
interface Project {
  id: string
  name: string
  author: string
  stylePrompt: string   // ★ 自由文本写作风格提示词（非固定枚举）
  createdAt: number
  updatedAt: number
}
```

#### Chapter
```ts
interface Chapter {
  id: string
  projectId: string
  title: string
  order: number
  content: string        // HTML（TipTap 输出）
  status: 'draft' | 'completed'
  createdAt: number
  updatedAt: number
}
```

#### WorldEntry（世界观条目 — 自定义分类）
```ts
interface WorldEntry {
  id: string
  projectId: string
  type: string           // ★ 用户自定义分类名：如 "势力"、"种族"、"魔法体系"
  name: string           // 条目名：如 "联邦残余军"
  attributes: Record<string, string>  // 属性：{ leader: "张三", scale: "千人" }
  notes: string          // 详细描述
  tags: string[]
  createdAt: number
  updatedAt: number
}
```

属性模板定义在 `WORLD_TEMPLATES`（types/index.ts），预设了「人物/地点/势力/物品/概念/事件」六种模板的属性字段。当 WorldEntry.type 匹配模板名时，卡片编辑会显示对应的属性输入框；不匹配时使用默认通用字段。

#### OutlineNode（大纲节点）
```ts
interface OutlineNode {
  id: string
  projectId: string
  parentId: string | null  // null = 根节点
  type: 'volume' | 'chapter' | 'section' | 'scene'
  title: string
  summary: string
  keywords: string[]
  chapterId: string | null  // 关联的写作章节ID
  foreshadowing: string     // 伏笔
  isBranch: boolean         // ★ 是否支线（主干=false, 分支=true）
  order: number
  expanded: boolean         // UI 展开/折叠状态
  createdAt: number
  updatedAt: number
}
```

#### MemoryContext（AI提示词组装时的记忆包）
```ts
interface MemoryContext {
  worldview: string         // L3: 世界观文本
  outline: string           // L2: 当前大纲
  keyEvents: string         // L2: 关键事件
  relatedExcerpts: string   // L1: 全文搜索返回的相关片段
  recentSummaries: string   // L1: 近期章节摘要
}
```

#### GlobalSettings
```ts
interface GlobalSettings {
  apiKey: string
  model: string              // 'deepseek-chat' | 'deepseek-reasoner'
  defaultTemperature: number // 0-1.5
  defaultMaxTokens: number   // 256-4096
}
```

#### 向导状态
```ts
interface WizardState {
  step: 'worldview' | 'storyline' | 'done'
  worldviewIntro: string
  worldCategories: { name: string; entries: { name: string; notes: string }[] }[]
  coreConflict: string
  outlineNodes: OutlineNode[]
}
```

---

## 7. 状态管理（Zustand Stores）

### useProjectStore (`src/stores/projectStore.ts`)
管理项目和章节的加载/设置/增删/内容更新。

| Action | 说明 |
|--------|------|
| `loadProjects()` | 从 DB 加载所有项目 |
| `loadChapters(projectId)` | 加载指定项目的章节 |
| `setCurrentProject(p)` | 设置当前项目 |
| `setCurrentChapter(ch)` | 设置当前章节（切换章节） |
| `addProject/removeProject` | 本地增删（同时需调 DB） |
| `addChapter/removeChapter` | 本地增删 |
| `updateChapterContent(id, content)` | 更新章节内容（编辑器自动保存） |
| `updateChapterTitle(id, title)` | 重命名章节 |
| `appendToEditor(text)` | ★ 将 AI 生成的文本写入编辑器（通过 `aiAppendText` 字段触发） |

### useSettingsStore (`src/stores/settingsStore.ts`)
全局设置的状态管理。单例 `id: 'global'`。

| Action | 说明 |
|--------|------|
| `load()` | 首次加载时从 DB 读取 |
| `save(updates)` | 部分更新并写入 DB |

### useMemoryStore (`src/stores/memoryStore.ts`)
世界观、摘要、关键事件的 CRUD + 当前记忆上下文。

| Action | 说明 |
|--------|------|
| `loadWorldview(projectId)` | 加载世界观条目 |
| `addWorldEntry/updateWorldEntry/removeWorldEntry` | 增删改 |
| `loadSummaries(projectId)` | 加载摘要列表 |
| `addSummary/removeSummary` | 增删 |
| `loadKeyEvents(projectId)` | 加载关键事件 |
| `addKeyEvent/removeKeyEvent` | 增删 |
| `setCurrentContext(context)` | 设置当前 AI 使用的记忆上下文 |

### useOutlineStore (`src/stores/outlineStore.ts`)
大纲节点树的管理。

| Action | 说明 |
|--------|------|
| `loadOutline(projectId)` | 加载大纲节点 |
| `addNode(parentId, type)` | 添加节点 |
| `updateNode(id, updates)` | 局部更新（改标题/summary/关联章节） |
| `removeNode(id)` | 删除节点及所有后代 |
| `toggleExpand(id)` | 切换 UI 展开状态 |
| `getChildren(parentId)` | 获取子节点（排序） |
| `linkChapter(nodeId, chapterId)` | 关联大纲节点与章节 |

---

## 8. 服务层

### db.ts — IndexedDB 封装
底层存储，使用 `idb` 库封装。所有操作都是 `async/await`。

关键函数：
- `getDB()` — 单例获取数据库实例（自动处理版本升级）
- Projects: `getAllProjects`, `getProject`, `saveProject`, `deleteProject`（级联删除所有关联数据）
- Chapters: `getChapters`, `getChapter`, `saveChapter`, `deleteChapter`
- Worldview: `getWorldview`, `saveWorldEntry`, `deleteWorldEntry`
- Summaries: `getSummaries`, `getSummaryByChapter`, `saveSummary`, `deleteSummary`
- KeyEvents: `getKeyEvents`, `saveKeyEvent`, `deleteKeyEvent`
- Outline: `getOutlineNodes`, `saveOutlineNode`, `deleteOutlineNode`（递归删子节点）
- Settings: `getSettings`, `saveSettings`

### deepseek.ts — AI 流式调用
```ts
generateStream(options: {
  apiKey, model, temperature, maxTokens,
  systemPrompt, userPrompt,
  onChunk: (text: string) => void,  // 每收到一个 token 调用
  onDone: () => void,
  onError: (error: Error) => void,
  signal?: AbortSignal               // 用于取消请求
})
```
- 端点: `https://api.deepseek.com/v1/chat/completions`
- 流式: `stream: true`，逐行解析 SSE（`data: {...}`）
- 结束标记: `data: [DONE]`
- 取消: `AbortController` → `signal`

### memory.ts — 记忆系统
- `generateChapterSummary(opts)` — 调用 DeepSeek 生成 150-300 字章节摘要
- `extractKeyEvents(opts)` — 从章节提取关键事件（JSON 输出，最多5个）
- `searchHistory(query, projectId, topK)` — 全文搜索（Fuse.js 对章节分段建索引）
- `buildMemoryContext(opts)` — ★ 核心函数：组装 MemoryContext
  - L3: 世界观全部条目 → 分组格式化为文本
  - L2: 大纲节点（当前章节标注）+ 关键事件（最近10条）
  - L1: 近期摘要（最近5章）+ 全文搜索返回的相关片段（top-K）
- `buildWorldviewText(entries)` — 将 WorldEntry[] 格式化为分类文本
- `buildOutlineText(nodes, currentChapterTitle)` — 将 OutlineNode[] 格式化为层级文本

---

## 9. 组件通信机制

### AI 文本插入编辑器
```
AIPanelV2 → appendToEditor(text) [projectStore]
  → aiAppendText 字段更新
  → WritingEditor 的 useEffect 监听到变化
  → editor.commands.insertContent(text) 写入 TipTap
```

### 编辑器自动保存
```
TipTap onUpdate → 400ms 防抖
  → updateChapterContent(id, content) [projectStore]
  → saveChapter() [db.ts] → IndexedDB
```

### 项目数据加载（Workspace 进入时）
```
Workspace useEffect
  → getProject(id)
  → setCurrentProject, loadChapters
  → loadWorldview, loadSummaries, loadKeyEvents, loadOutline
  → loadSettings
```

---

## 10. UI 布局详解

### 写作台（Workspace）— 三栏布局

```
┌──────── 240px ────────┬────────── flex-1 ─────────┬─────── 320px ────────┐
│   LeftSidebar         │     CenterEditor           │    RightPanel        │
│                       │                            │                      │
│  [返回] 书名          │   《第X章 ...》            │  [目录|AI创作|记忆]  │
│                       │                            │                      │
│  [大纲|世界观]        │   TipTap 编辑器            │  目录Tab:            │
│                       │   (自动保存, 400ms)        │    电子书式TOC       │
│  大纲Tab:             │   HTML content             │    点击跳转章节      │
│    树状大纲           │                            │                      │
│    点击节点创建章节   │   字数: xxx   已自动保存   │  AI创作Tab:          │
│                       │                            │    续写/润色/扩写/缩减│
│  世界观Tab:           │                            │    生成摘要          │
│    分类+条目列表      │                            │    AI结构规划        │
│                       │                            │                      │
│                       │                            │  记忆Tab:            │
│                       │                            │    当前记忆/世界观   │
│                       │                            │    摘要/事件卡片     │
└───────────────────────┴────────────────────────────┴──────────────────────┘
```

### 设置向导（ProjectWizard）— 全屏

```
Step1: 世界观
  ├ 一句话简介
  ├ [🤖 AI 生成世界观] 按钮
  ├ 自定义分类（每个分类下可加多个条目）
  │  ├ 分类1: 势力
  │  │  ├ 条目1: 联邦残余军 | 描述...
  │  │  └ [+ 添加条目]
  │  └ [+ 添加分类]
  ├ 核心冲突
  └ [下一步：故事线]

Step2: 故事线
  ├ [🤖 AI 推荐结构] [手动添加卷] [添加独立支线]
  ├ 树状图（主线=主干，支线=分支）
  │  ├ 📚第一卷
  │  │  ├ 📖第1章
  │  │  └ 🔀支线
  │  └ 📚第二卷
  └ [完成设置，开始写作]
```

---

## 11. 当前开发进度

### 已完成 ✓

| 阶段 | 功能 | 状态 |
|------|------|------|
| M1 | Vite + React + TS + Tailwind 项目 | done |
| M1 | 项目管理 CRUD（IndexedDB） | done |
| M1 | TipTap 编辑器 + 自动保存 | done |
| M1 | DeepSeek API 流式续写 | done |
| M1 | 三栏布局 | done |
| M2 | 世界观 CRUD（自定义分类） | done |
| M2 | 章节摘要 AI 生成 | done |
| M2 | 关键事件 AI 提取 | done |
| M2 | 全文搜索（Fuse.js）+ 记忆上下文组装 | done |
| M2 | 记忆浏览器（MemoryPanel） | done |
| M3 | 树状大纲编辑器 | done |
| M3 | 大纲节点 → 章节关联 | done |
| M3 | 世界观卡片增强（属性模板） | done |
| M3 | 全局设置面板 | done |
| M3 | 两步骤设置向导（世界观 + 故事线） | done |
| M3 | AI 辅助构建世界观 | done |
| M3 | AI 面板四模式（续写/润色/扩写/缩减） | done |
| M4 | **大纲模型重构**（volume/chapter/section/scene → main/branch） | done |
| M4 | **双主线故事骨架 + 向导改造** | done |
| M4 | **目录 Tab AI 自动分卷 + 卷章编辑** | done |
| M4 | **黑白主题切换**（CSS 变量 + Settings 开关） | done |
| M4 | **左右边栏可拖拽缩放**（useResizable hook） | done |
| M4 | **Toast 错误提示 + 字数修复 + 世界观详情** | done |

### M4 新增文件

```
src/hooks/useResizable.ts              # 边栏拖拽缩放 hook
src/components/shared/ResizeHandle.tsx  # 拖拽手柄组件
src/components/shared/Toast.tsx         # 全局 Toast 通知系统
```

### M4 数据模型变更

```
OutlineNodeType: 'volume'|'chapter'|'section'|'scene' → 'main'|'branch'
OutlineNode: 移除 isBranch → 新增 lineId
新增: VolumeChapterPlan, VolumePlanItem, ChapterPlanItem
新增: AIStorylineRecommendation (替代 AIStructureRecommendation)
GlobalSettings: 新增 theme: 'dark'|'light'
IndexedDB: v4 → v5, 新增 volumePlans 表
```

---

## 12. 后续版本规划

### M5: 写作增强（下一阶段）

| 优先级 | 功能 | 描述 |
|--------|------|------|
| **高** | 文本选中编辑 | 编辑器选中文字后右键调用 AI 润色/扩写/缩减，替换选中区域 |
| **高** | AI 一致性检查 | 生成后与世界观比对，高亮矛盾点（如人物属性前后不一致） |
| **中** | 灵感推荐 | 情节僵局时 AI 给出 3 条发展建议，点击自动填入大纲或续写 |
| **中** | 章节/大纲拖拽排序 | 目录和左栏大纲中拖拽调整节点顺序和层级 |
| **中** | 写作统计面板 | 显示总字数、章节数、完成率、每日字数趋势 |

### M6: 导出与桌面化

| 优先级 | 功能 | 描述 |
|--------|------|------|
| **高** | epub/txt/docx 导出 | 一键导出排版精美的电子书，支持封面、目录、样式 |
| **高** | Electron 打包 | 包装为 Windows/Mac 桌面应用，独立窗口运行 |
| **中** | 本地文件持久化 | 支持选择本地文件夹存储项目，脱离 IndexedDB |
| **中** | 自动备份 | 定时备份项目文件，防止数据丢失 |

### M7: 精细化打磨

| 优先级 | 功能 | 描述 |
|--------|------|------|
| **中** | 记忆自动压缩 | 旧章节摘要二次摘要，控制上下文长度 |
| **低** | 向量检索 | 替换 Fuse.js 全文搜索为 embedding 向量相似度 |
| **低** | 多语言支持 | 界面中/英切换 |
| **低** | 插件系统 | 开放自定义 AI prompt 模板和导出格式插件 |

### 里程碑总览

```
M1 ──→ M2 ──→ M3 ──→ M4 ──→ M5 ──→ M6 ──→ M7
基础   记忆   大纲   UI    写作   桌面   打磨
框架   系统   结构   更新   增强   应用   完善
```

---

## 13. 关键开发注意事项

### IndexedDB 版本迁移

修改 `db.ts` 中的表结构时，必须：
1. 递增 `openDB('ai-novel-writer', VERSION_HERE, ...)` 中的版本号
2. 在 `upgrade` 回调中添加 `if (oldVersion < NEW_VERSION)` 条件块
3. 新表只需 `createObjectStore`；已有表不需要重复创建

### 注意事项：修复错误后需清理 IndexedDB

如果数据模型变更导致旧数据不兼容，浏览器中手动清除：DevTools → Application → IndexedDB → ai-novel-writer → Delete database。

### DeepSeek API

- 端点: `https://api.deepseek.com/v1/chat/completions`
- API Key 在全局设置中配置（首页 ⚙️ 按钮），存储于 IndexedDB `settings` 表
- 流式输出必须是 `stream: true`，逐行 SSE 解析
- DeepSeek 的 SSE 每行格式: `data: {"choices":[{"delta":{"content":"文本"}}]}`
- 结束标记: `data: [DONE]`

### TipTap 编辑器

- 编辑器内容存储为 HTML
- `editor.commands.setContent(html)` 用于加载已有内容
- `editor.commands.insertContent(html)` 用于 AI 在光标后插入
- `editor.getText()` 获取纯文本（用于字数统计和 AI prompt）
- `editor.getHTML()` 获取 HTML（用于存储）
- 通过 Zustand store 的 `aiAppendText` 字段实现 AI→编辑器的通信

### Tailwind CSS v4

- 使用 `@tailwindcss/postcss` 插件（而非 v3 的 `tailwindcss` 插件）
- 配置文件: `postcss.config.js`（不需要 `tailwind.config.js`）
- CSS 入口: `src/index.css` 中的 `@import "tailwindcss";`
- 主题变量定义在 `:root` / `.dark` / `.light` 中
- 组件中使用 `var(--xxx)` 语法引用主题变量

### TypeScript 严格模式

启用了 `strict`, `noUnusedLocals`, `noUnusedParameters`。所有未使用的变量/导入都会导致编译失败。注意：
- Zustand store 如果用不到 `get`，只写 `(set) => ({})`
- 解构时不要解构不用的字段

---

## 14. 常用命令速查

```bash
cd "E:\文档\ai code\ai-novel-writer"

# 开发
npm run dev              # 启动开发服务器
npm run build            # 生产构建
npx tsc --noEmit         # 类型检查

# 安装新依赖
npm install <package>

# 清理
rm -rf dist node_modules
npm install
```
