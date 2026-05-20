import type { BookData, BookChapter, WorldviewSection, ExportOptions } from './types'
import { getProject, getChapters, getWorldview, getOutlineNodes } from '@/services/db'
import { generateEpub } from './epub'
import { generateDocx } from './docx'
import { generateTxt } from './txt'
import { saveAs } from 'file-saver'
import type { Chapter, WorldEntry, OutlineNode } from '@/types'

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function formatOutlineText(nodes: OutlineNode[]): string {
  // Build a tree from flat list
  const nodeMap = new Map<string, OutlineNode & { children: (OutlineNode & { children: OutlineNode[] })[] }>()
  const roots: (OutlineNode & { children: any[] })[] = []

  // First pass: create entries
  for (const node of nodes) {
    const enriched = { ...node, children: [] as any[] }
    nodeMap.set(node.id, enriched)
  }

  // Second pass: build tree
  for (const node of nodes) {
    const entry = nodeMap.get(node.id)!
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.children.push(entry)
    } else {
      roots.push(entry)
    }
  }

  // Sort children by order
  const sortChildren = (list: { order: number; children: any[] }[]) => {
    list.sort((a, b) => a.order - b.order)
    for (const item of list) sortChildren(item.children)
  }
  sortChildren(roots)

  // Format as text
  const lines: string[] = []
  function render(node: { title: string; type: string; summary: string; children: any[] }, indent: number) {
    const prefix = '  '.repeat(indent)
    const typeLabel = node.type === 'main' ? '主线' : '分支'
    lines.push(`${prefix}[${typeLabel}] ${node.title}`)
    if (node.summary) {
      lines.push(`${prefix}  ${node.summary}`)
    }
    for (const child of node.children) {
      render(child, indent + 1)
    }
  }

  for (const root of roots) {
    render(root, 0)
    lines.push('')
  }

  return lines.join('\n')
}

export async function collectBookData(projectId: string): Promise<BookData> {
  const project = await getProject(projectId)
  if (!project) {
    throw new Error(`Project not found: ${projectId}`)
  }

  const chapters: Chapter[] = await getChapters(projectId)
  const worldview: WorldEntry[] = await getWorldview(projectId)
  const outlineNodes: OutlineNode[] = await getOutlineNodes(projectId)

  // Convert chapters
  const bookChapters: BookChapter[] = chapters.map(ch => ({
    title: ch.title,
    order: ch.order,
    contentHtml: ch.content,
    contentText: stripHtml(ch.content),
    status: ch.status,
  }))

  // Group worldview by type
  const worldviewMap = new Map<string, WorldEntry[]>()
  for (const entry of worldview) {
    const type = entry.type || '未分类'
    if (!worldviewMap.has(type)) {
      worldviewMap.set(type, [])
    }
    worldviewMap.get(type)!.push(entry)
  }

  const worldviewSections: WorldviewSection[] = []
  for (const [type, entries] of worldviewMap.entries()) {
    worldviewSections.push({
      type,
      entries: entries.map(e => ({
        name: e.name,
        notes: e.notes,
        attributes: e.attributes,
      })),
    })
  }

  // Format outline as text
  const outlineText = formatOutlineText(outlineNodes)

  return {
    title: project.name,
    author: project.author || '',
    stylePrompt: project.stylePrompt || '',
    chapters: bookChapters,
    worldview: worldviewSections,
    outlineText,
  }
}

export async function exportBook(projectId: string, options: ExportOptions): Promise<void> {
  const book = await collectBookData(projectId)

  let blob: Blob
  let filename: string

  switch (options.format) {
    case 'epub':
      blob = await generateEpub(book, options)
      filename = `${book.title}.epub`
      break
    case 'docx':
      blob = await generateDocx(book, options)
      filename = `${book.title}.docx`
      break
    case 'txt':
      blob = await generateTxt(book, options)
      filename = `${book.title}.txt`
      break
    case 'json': {
      const jsonStr = JSON.stringify(book, null, 2)
      blob = new Blob([jsonStr], { type: 'application/json' })
      filename = `${book.title}-backup.json`
      break
    }
  }

  saveAs(blob, filename)
}

export type { BookData, BookChapter, WorldviewSection, ExportFormat, ExportOptions } from './types'
