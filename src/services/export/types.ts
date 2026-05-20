export interface BookChapter {
  title: string
  order: number
  contentHtml: string
  contentText: string
  status: 'draft' | 'completed'
}

export interface WorldviewSection {
  type: string
  entries: { name: string; notes: string; attributes: Record<string, string> }[]
}

export interface BookData {
  title: string
  author: string
  stylePrompt: string
  chapters: BookChapter[]
  worldview: WorldviewSection[]
  outlineText: string
}

export type ExportFormat = 'epub' | 'docx' | 'txt' | 'json'

export interface ExportOptions {
  format: ExportFormat
  includeCover: boolean
  includeWorldview: boolean
  includeTitlePage: boolean
  author: string
}
