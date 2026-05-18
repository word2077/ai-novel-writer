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
| 当前版本 | v0.5 (M1~M5) |
| 开发环境 | Windows, Node.js v24.15.0, npm 11.12.1 |

## 仓库简介 (GitHub Description)

> AI 原生长篇小说创作工具 — 世界观构建、主线/支线故事骨架、AI续写润色、一致性检查、自动分卷、写作统计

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
