export interface Project {
  id: string
  name: string
  author: string
  stylePrompt: string   // 自由文本写作风格提示词（替代固定dropdown）
  createdAt: number
  updatedAt: number
}

export interface Chapter {
  id: string
  projectId: string
  title: string
  order: number
  content: string
  status: 'draft' | 'completed'
  createdAt: number
  updatedAt: number
}

// ─── Global Settings ──────────────────────────────────

export interface GlobalSettings {
  apiKey: string
  model: string
  defaultTemperature: number
  defaultMaxTokens: number
  theme: 'dark' | 'light'
  backupEnabled: boolean
  backupInterval: number     // 分钟
  backupFolder: string
}

// ─── Memory Types ─────────────────────────────────────

export interface WorldEntry {
  id: string
  projectId: string
  type: string           // 用户自定义分类名，如 "势力"、"种族"、"魔法体系"
  name: string
  attributes: Record<string, string>
  notes: string
  tags: string[]
  createdAt: number
  updatedAt: number
}

// Attribute definitions for common entry types (used as templates)
export interface WorldCategoryTemplate {
  type: string
  label: string
  attrs: { key: string; label: string; placeholder: string }[]
}

export const WORLD_TEMPLATES: WorldCategoryTemplate[] = [
  {
    type: '人物', label: '人物',
    attrs: [
      { key: 'age', label: '年龄', placeholder: '25' },
      { key: 'gender', label: '性别', placeholder: '男' },
      { key: 'role', label: '定位', placeholder: '主角/配角/反派' },
      { key: 'personality', label: '性格', placeholder: '勇敢果断' },
      { key: 'ability', label: '能力', placeholder: '剑术高手' },
    ],
  },
  {
    type: '地点', label: '地点',
    attrs: [
      { key: 'region', label: '所属区域', placeholder: '东海之滨' },
      { key: 'climate', label: '气候', placeholder: '四季如春' },
      { key: 'features', label: '特征', placeholder: '以矿业闻名' },
    ],
  },
  {
    type: '势力', label: '势力',
    attrs: [
      { key: 'leader', label: '首领', placeholder: '张三' },
      { key: 'scale', label: '规模', placeholder: '千人' },
      { key: 'ideology', label: '理念', placeholder: '维护正义' },
    ],
  },
  {
    type: '物品', label: '物品',
    attrs: [
      { key: 'origin', label: '来源', placeholder: '古神遗物' },
      { key: 'power', label: '能力', placeholder: '操控时间' },
      { key: 'owner', label: '持有者', placeholder: '主角' },
    ],
  },
  {
    type: '概念', label: '概念',
    attrs: [
      { key: 'definition', label: '定义', placeholder: '一种古老的能量' },
      { key: 'rules', label: '规则', placeholder: '使用限制' },
    ],
  },
  {
    type: '事件', label: '事件',
    attrs: [
      { key: 'date', label: '时间', placeholder: '纪元前100年' },
      { key: 'participants', label: '参与者', placeholder: '诸神' },
      { key: 'impact', label: '影响', placeholder: '世界分裂' },
    ],
  },
]

export interface ChapterSummary {
  id: string
  chapterId: string
  projectId: string
  chapterTitle: string
  chapterOrder: number
  summary: string
  keywords: string[]
  createdAt: number
}

export interface KeyEvent {
  id: string
  projectId: string
  chapterId: string
  title: string
  description: string
  importance: 'major' | 'minor'
  createdAt: number
}

export interface MemoryContext {
  worldview: string
  outline: string
  keyEvents: string
  relatedExcerpts: string
  recentSummaries: string
}

// ─── Outline Types ────────────────────────────────────

export type OutlineNodeType = 'main' | 'branch'

export interface OutlineNode {
  id: string
  projectId: string
  parentId: string | null
  type: OutlineNodeType
  lineId: string            // 所属主线ID（main节点 lineId=自己的id，branch节点 lineId=最近main祖先的id）
  title: string
  summary: string
  keywords: string[]
  chapterId: string | null
  foreshadowing: string
  order: number
  expanded: boolean
  createdAt: number
  updatedAt: number
}

// ─── AI Storyline Recommendation ──────────────────────

export interface AIStorylineRecommendation {
  mainLines: {
    title: string
    summary: string
    branches: {
      title: string
      summary: string
    }[]
  }[]
}

// ─── Volume/Chapter Plan Types ────────────────────────

export interface ChapterPlanItem {
  id: string
  title: string
  summary: string
  estimatedWords: number
  order: number
}

export interface VolumePlanItem {
  id: string
  title: string
  summary: string
  order: number
  chapters: ChapterPlanItem[]
}

export interface VolumeChapterPlan {
  id: string
  projectId: string
  volumes: VolumePlanItem[]
  aiGenerated: boolean
  createdAt: number
  updatedAt: number
}

// ─── Wizard State ─────────────────────────────────────

export interface WizardState {
  step: 'worldview' | 'storyline' | 'done'
  worldviewIntro: string     // 一句话简介
  worldCategories: { name: string; entries: { name: string; notes: string }[] }[]
  coreConflict: string
  outlineNodes: OutlineNode[]
}
