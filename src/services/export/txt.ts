import type { BookData, ExportOptions } from './types'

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

export async function generateTxt(book: BookData, options: ExportOptions): Promise<Blob> {
  const lines: string[] = []

  // UTF-8 BOM so Chinese displays correctly in Windows Notepad
  lines.push('\uFEFF')

  // Optional title page header
  if (options.includeTitlePage) {
    lines.push(`${book.title}`)
    lines.push(`作者：${book.author || '未知'}`)
    lines.push('')
    lines.push('═'.repeat(60))
    lines.push('')
  }

  // Optional cover section
  if (options.includeCover) {
    lines.push(`《${book.title}》`)
    if (book.author) {
      lines.push(`作者：${book.author}`)
    }
    lines.push('')
    lines.push('═'.repeat(50))
    lines.push('')
  }

  // Chapters
  for (const ch of book.chapters) {
    lines.push(`第${ch.order}章 ${ch.title}`)
    lines.push('')
    lines.push(ch.contentText)
    lines.push('')
    lines.push('═'.repeat(10))
    lines.push('')
  }

  // Optional worldview appendix
  if (options.includeWorldview && book.worldview.length > 0) {
    lines.push('═'.repeat(50))
    lines.push('附录：世界观设定')
    lines.push('═'.repeat(50))
    lines.push('')
    for (const section of book.worldview) {
      lines.push(`【${section.type}】`)
      for (const entry of section.entries) {
        lines.push(`  ◆ ${entry.name}`)
        if (entry.notes) {
          lines.push(`    ${entry.notes}`)
        }
        const attrPairs = Object.entries(entry.attributes)
        if (attrPairs.length > 0) {
          for (const [key, value] of attrPairs) {
            lines.push(`    ${key}: ${value}`)
          }
        }
      }
      lines.push('')
    }
  }

  const text = lines.join('\n')
  return new Blob([text], { type: 'text/plain;charset=utf-8' })
}

export { stripHtml }
