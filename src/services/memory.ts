import Fuse from 'fuse.js'
import type { Chapter, WorldEntry, MemoryContext, OutlineNode } from '@/types'
import {
  getWorldview, getSummaries, getKeyEvents, getChapters,
  getOutlineNodes,
} from './db'

// ─── Summary Generation ──────────────────────────────────

interface SummaryGenOpts {
  apiKey: string
  chapter: Chapter
  projectStyle: string
}

export async function generateChapterSummary(opts: SummaryGenOpts): Promise<string> {
  const { apiKey, chapter, projectStyle } = opts
  const textContent = chapter.content.replace(/<[^>]*>/g, '')

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content: `你是一位专业的文学编辑。请用约150-300字概括以下小说章节的内容，突出关键情节、人物发展和重要转折。只输出摘要，不要添加评价。`,
        },
        {
          role: 'user',
          content: `【章节标题】${chapter.title}\n【写作风格】${projectStyle}\n\n【正文】\n${textContent.slice(0, 6000)}\n\n请概括：`,
        },
      ],
      temperature: 0.3,
      max_tokens: 400,
      stream: false,
    }),
  })

  if (!response.ok) {
    throw new Error(`摘要生成失败 (${response.status})`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content?.trim() || '(摘要生成失败)'
}

// ─── Key Event Extraction ────────────────────────────────

interface EventExtractionOpts {
  apiKey: string
  chapter: Chapter
  projectStyle: string
}

export async function extractKeyEvents(opts: EventExtractionOpts): Promise<{ title: string; description: string; importance: 'major' | 'minor' }[]> {
  const { apiKey, chapter } = opts
  const textContent = chapter.content.replace(/<[^>]*>/g, '')

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        {
          role: 'system',
          content: `从小说章节中提取关键事件。返回JSON数组，每个事件包含：title(事件名), description(简述), importance("major"或"minor")。最多提取5个事件。只输出JSON数组，不要其他文字。`,
        },
        {
          role: 'user',
          content: `章节：${chapter.title}\n\n${textContent.slice(0, 6000)}`,
        },
      ],
      temperature: 0.2,
      max_tokens: 600,
      stream: false,
    }),
  })

  if (!response.ok) throw new Error(`事件提取失败 (${response.status})`)

  const data = await response.json()
  const raw = data.choices?.[0]?.message?.content?.trim() || '[]'

  try {
    const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim()
    return JSON.parse(cleaned)
  } catch {
    return []
  }
}

// ─── Full-Text Search ────────────────────────────────────

interface SearchResult {
  chapterId: string
  chapterTitle: string
  chapterOrder: number
  text: string        // matched snippet
  score: number       // lower = better match
}

let fuseIndex: Fuse<{ chapterId: string; chapterTitle: string; chapterOrder: number; text: string }> | null = null

export async function searchHistory(
  query: string,
  projectId: string,
  topK: number = 5
): Promise<SearchResult[]> {
  const chapters = await getChapters(projectId)

  // Build search corpus: chunk each chapter into ~500 char segments
  const chunks = chapters.flatMap((ch) => {
    const text = ch.content.replace(/<[^>]*>/g, '')
    const segmentSize = 500
    const results: { chapterId: string; chapterTitle: string; chapterOrder: number; text: string }[] = []
    for (let i = 0; i < text.length; i += segmentSize) {
      const chunk = text.slice(i, i + segmentSize)
      if (chunk.trim().length > 20) {
        results.push({
          chapterId: ch.id,
          chapterTitle: ch.title,
          chapterOrder: ch.order,
          text: chunk,
        })
      }
    }
    return results
  })

  fuseIndex = new Fuse(chunks, {
    keys: ['text'],
    threshold: 0.6,
    ignoreLocation: true,
    minMatchCharLength: 2,
  })

  const results = fuseIndex.search(query, { limit: topK })
  return results.map((r) => ({
    chapterId: r.item.chapterId,
    chapterTitle: r.item.chapterTitle,
    chapterOrder: r.item.chapterOrder,
    text: r.item.text,
    score: r.score ?? 1,
  }))
}

// ─── Memory Context Builder ──────────────────────────────

interface BuildMemoryOpts {
  projectId: string
  currentChapterTitle: string
  currentContent: string
  topK?: number
}

export async function buildMemoryContext(opts: BuildMemoryOpts): Promise<MemoryContext> {
  const { projectId, currentChapterTitle, currentContent, topK = 5 } = opts

  // L3: Worldview (constant injection)
  const worldview = await getWorldview(projectId)
  const worldviewText = buildWorldviewText(worldview)

  // L2: Outline (current chapter's position in the structure)
  const outlineNodes = await getOutlineNodes(projectId)
  const outlineText = buildOutlineText(outlineNodes, currentChapterTitle)

  // L2: Key events
  const events = await getKeyEvents(projectId)
  const keyEventsText = events.slice(-10).map((e) =>
    `[${e.importance === 'major' ? '★重要' : '·次要'}] ${e.title}：${e.description}`
  ).join('\n')

  // L1: Recent summaries
  const summaries = await getSummaries(projectId)
  const recentSummariesText = summaries.slice(-5).map((s) =>
    `《${s.chapterTitle}》：${s.summary}`
  ).join('\n')

  // L1: Relevant excerpts (search history using current content as query)
  const textContent = currentContent.replace(/<[^>]*>/g, '')
  // Use last 300 chars as search query
  const searchQuery = textContent.slice(-300) || currentChapterTitle
  const excerpts = await searchHistory(searchQuery, projectId, topK)
  const excerptsText = excerpts.map((e) =>
    `[《${e.chapterTitle}》匹配度${Math.round((1 - e.score) * 100)}%] ${e.text.slice(0, 300)}`
  ).join('\n\n')

  return {
    worldview: worldviewText,
    outline: outlineText,
    keyEvents: keyEventsText,
    relatedExcerpts: excerptsText,
    recentSummaries: recentSummariesText,
  }
}

function buildWorldviewText(entries: WorldEntry[]): string {
  if (entries.length === 0) return '（暂无世界观设定）'

  const groups: Record<string, WorldEntry[]> = {}
  for (const e of entries) {
    if (!groups[e.type]) groups[e.type] = []
    groups[e.type].push(e)
  }

  const typeLabels: Record<string, string> = {
    character: '人物',
    location: '地点',
    faction: '势力',
    item: '物品',
    concept: '概念',
    event: '事件',
  }

  return Object.entries(groups).map(([type, items]) => {
    const label = typeLabels[type] || type
    return `【${label}】\n${items.map((e) => {
      const attrs = Object.entries(e.attributes).map(([k, v]) => `${k}: ${v}`).join(', ')
      const notes = e.notes ? `\n  备注: ${e.notes}` : ''
      return `  - ${e.name}${attrs ? ` (${attrs})` : ''}${notes}`
    }).join('\n')}`
  }).join('\n\n')
}

export function buildOutlineText(nodes: OutlineNode[], currentChapterTitle?: string): string {
  if (nodes.length === 0) return '（暂无大纲）'

  const typeLabels: Record<string, string> = {
    main: '主线', branch: '支线',
  }

  // Sort: null parent first, then by parent order
  const sorted = [...nodes].sort((a, b) => {
    const aLevel = getDepth(a, nodes)
    const bLevel = getDepth(b, nodes)
    if (aLevel !== bLevel) return aLevel - bLevel
    return a.order - b.order
  })

  const lines: string[] = []
  for (const node of sorted) {
    const depth = getDepth(node, nodes)
    const indent = '  '.repeat(depth)
    const marker = node.title === currentChapterTitle ? ' ← 当前' : ''
    lines.push(`${indent}${typeLabels[node.type] || node.type}: ${node.title}${marker}`)
    if (node.summary) {
      lines.push(`${indent}  摘要: ${node.summary}`)
    }
    if (node.keywords.length > 0) {
      lines.push(`${indent}  关键词: ${node.keywords.join(', ')}`)
    }
  }

  return lines.join('\n')
}

function getDepth(node: OutlineNode, allNodes: OutlineNode[]): number {
  let depth = 0
  let current = node
  while (current.parentId) {
    depth++
    const parent = allNodes.find((n) => n.id === current.parentId)
    if (!parent) break
    current = parent
  }
  return depth
}
