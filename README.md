# AI 小说创作助手

基于 DeepSeek API 的 AI 原生长篇小说创作工具，融合结构化项目管理与智能写作辅助。

## 功能概览

### 项目管理
- 多项目支持，IndexedDB 本地持久化
- 写作风格自由文本提示词

### 世界观构建
- 自定义分类（人物/地点/势力/物品/概念/事件）
- AI 根据简介一键生成世界观
- 卡片式编辑，属性模板

### 故事骨架
- **主线 + 支线** 树状故事结构
- 支持 **双主线** 叙事（如主角线 + 反派线）
- AI 推荐故事结构

### AI 创作
- **四种模式**：续写 / 润色 / 扩写 / 缩减
- **选区编辑**：选中文字精准处理
- **一致性检查**：自动比对世界观，高亮矛盾
- **灵感建议**：情节僵局时给出 3 条发展建议
- 流式输出，实时预览

### 分级记忆系统
| 层级 | 类型 | 说明 |
|------|------|------|
| L3 | 世界观 | 全部设定上下文 |
| L2 | 大纲 + 关键事件 | 情节记忆 |
| L1 | 章节摘要 + 全文检索 | 近期上下文 |
| L0 | 当前章节 | 工作记忆 |

### AI 自动分卷
- AI 根据故事骨架自动分配卷/章/字数
- 审核视图可编辑调整
- 一键确认创建章节

### 写作统计
- 总字数、日均字数、章节完成率
- 每日写字趋势折线图
- 各章节字数进度条

### 界面定制
- 深色/浅色主题切换
- 左右边栏可拖拽缩放

## 技术栈

| 层面 | 技术 |
|------|------|
| 构建 | Vite 6 |
| 框架 | React 18 + TypeScript 5.6 |
| 样式 | Tailwind CSS 4 |
| 编辑器 | TipTap (ProseMirror) |
| 状态管理 | Zustand 5 |
| 存储 | IndexedDB (idb) |
| 搜索 | Fuse.js |
| 拖拽 | @dnd-kit |
| 图表 | Recharts |
| AI | DeepSeek API (流式 SSE) |

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
# → http://localhost:5173/

# 类型检查
npx tsc --noEmit

# 生产构建
npm run build
```

## 项目结构

```
src/
├── components/
│   ├── ai/AIPanelV2.tsx         # AI 创作面板
│   ├── editor/WritingEditor.tsx # TipTap 编辑器
│   ├── layout/
│   │   ├── Workspace.tsx        # 三栏主工作台
│   │   ├── LeftSidebar.tsx      # 大纲/世界观
│   │   └── RightPanel.tsx       # 目录/AI/记忆/统计
│   ├── wizard/ProjectWizard.tsx # 项目设置向导
│   ├── memory/MemoryPanel.tsx   # 记忆浏览器
│   ├── outline/OutlineTree.tsx  # 大纲树编辑器
│   ├── stats/StatsPanel.tsx     # 写作统计
│   └── shared/                  # Toast、ResizeHandle
├── stores/                      # Zustand 状态管理
├── services/                    # DB、AI、记忆、一致性检查
├── hooks/useResizable.ts        # 边栏拖拽缩放
└── types/index.ts               # 类型定义
```

## 版本

**v0.5** — M1~M4 完成，M5 进行中

| 里程碑 | 内容 |
|--------|------|
| M1 | 基础框架、项目管理、编辑器、AI 续写 |
| M2 | 世界观、分级记忆系统 |
| M3 | 树状大纲、设置向导 |
| M4 | 主线/支线模型、AI 分卷、主题切换、边栏缩放 |
| M5 | 选区编辑、一致性检查、灵感建议、拖拽排序、统计面板 |
| M6 | epub/txt/docx 导出、Electron 桌面打包 |
| M7 | 记忆压缩、向量检索、多语言、插件系统 |

## 开发

- **开发环境**: Windows, Node.js v24.15.0
- **详细文档**: [DEVELOPMENT.md](DEVELOPMENT.md)
