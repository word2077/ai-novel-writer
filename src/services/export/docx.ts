import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  PageBreak,
} from 'docx'
import type { BookData, ExportOptions } from './types'

interface ParsedNode {
  tag: string
  text: string
  bold: boolean
  italic: boolean
}

/**
 * Simple TipTap HTML to docx paragraph converter.
 * Handles p, h1-h3, strong, em, blockquote. Strips unsupported tags.
 */
function htmlToDocxParagraphs(html: string): Paragraph[] {
  // Strip wrapper <p> tags and process content
  const parts = html.split(/(<p[^>]*>|<\/p>|<h[123][^>]*>|<\/h[123]>|<blockquote[^>]*>|<\/blockquote>)/gi)
  const paragraphs: Paragraph[] = []
  let currentHeading: number = 0
  let inBlockquote = false

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]
    if (!part) continue

    // Opening tags
    if (/^<p[^>]*>/i.test(part)) {
      currentHeading = 0
      continue
    }
    if (/^<h1[^>]*>/i.test(part)) { currentHeading = 1; continue }
    if (/^<h2[^>]*>/i.test(part)) { currentHeading = 2; continue }
    if (/^<h3[^>]*>/i.test(part)) { currentHeading = 3; continue }
    if (/^<blockquote[^>]*>/i.test(part)) { inBlockquote = true; continue }

    // Closing tags
    if (part === '</p>') { currentHeading = 0; continue }
    if (/^<\/h[123]>$/i.test(part)) { currentHeading = 0; continue }
    if (part === '</blockquote>') { inBlockquote = false; continue }

    // Content (only process text between known block tags)
    const text = part.trim()
    if (!text) continue

    const runs = parseInlineNodes(text)
    if (runs.length === 0) continue

    const children = runs.map(r =>
      new TextRun({
        text: r.text,
        bold: r.bold,
        italics: r.italic,
      })
    )

    let heading: (typeof HeadingLevel)[keyof typeof HeadingLevel] | undefined
    if (currentHeading === 1) heading = HeadingLevel.HEADING_1
    else if (currentHeading === 2) heading = HeadingLevel.HEADING_2
    else if (currentHeading === 3) heading = HeadingLevel.HEADING_3

    paragraphs.push(
      new Paragraph({
        children,
        heading,
        ...(inBlockquote ? { indent: { left: 720, right: 720 }, italics: true } : {}),
      })
    )
  }

  return paragraphs
}

function parseInlineNodes(input: string): ParsedNode[] {
  const results: ParsedNode[] = []
  let remaining = input

  while (remaining.length > 0) {
    const strongMatch = remaining.match(/<strong>(.*?)<\/strong>/i)
    const emMatch = remaining.match(/<em>(.*?)<\/em>/i)
    const stripMatch = remaining.match(/<\/?[^>]+>/)

    if (stripMatch && stripMatch.index !== undefined) {
      // Text before the tag
      const before = remaining.substring(0, stripMatch.index)
      if (before.trim()) {
        results.push({ tag: 'text', text: decodeEntities(before), bold: false, italic: false })
      }
      // Remove the tag
      remaining = remaining.substring(stripMatch.index + stripMatch[0].length)
      // If it was strong or em, extract its content
      if (strongMatch && remaining.startsWith(strongMatch[1])) {
        // Already consumed above; add content
      } else if (emMatch && remaining.startsWith(emMatch[1])) {
        // Already consumed above
      }
      continue
    }

    // Check for <strong> at current position
    if (remaining.startsWith('<strong>')) {
      const end = remaining.indexOf('</strong>')
      if (end > 0) {
        const inner = remaining.substring(8, end)
        results.push({ tag: 'strong', text: decodeEntities(inner), bold: true, italic: false })
        remaining = remaining.substring(end + 9)
        continue
      }
    }

    // Check for <em> at current position
    if (remaining.startsWith('<em>')) {
      const end = remaining.indexOf('</em>')
      if (end > 0) {
        const inner = remaining.substring(4, end)
        results.push({ tag: 'em', text: decodeEntities(inner), bold: false, italic: true })
        remaining = remaining.substring(end + 5)
        continue
      }
    }

    // Plain text - take all until next <
    const nextTag = remaining.indexOf('<')
    if (nextTag === -1) {
      if (remaining.trim()) {
        results.push({ tag: 'text', text: decodeEntities(remaining), bold: false, italic: false })
      }
      break
    } else {
      if (nextTag > 0) {
        results.push({ tag: 'text', text: decodeEntities(remaining.substring(0, nextTag)), bold: false, italic: false })
      }
      remaining = remaining.substring(nextTag)
      continue
    }
  }

  return results
}

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
}

export async function generateDocx(book: BookData, options: ExportOptions): Promise<Blob> {
  const children: (Paragraph | PageBreak)[] = []

  // Section 1: Cover
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: book.title,
          bold: true,
          size: 48,
          font: 'SimHei',
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400, before: 2000 },
    })
  )

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: book.author || '未知作者',
          size: 28,
          font: 'SimHei',
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 200 },
    })
  )

  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: 'AI小说创作助手 生成',
          size: 20,
          color: '999999',
        }),
      ],
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  )

  // Page break after cover
  children.push(
    new Paragraph({
      children: [new PageBreak()],
    })
  )

  // Contents page with heading
  children.push(
    new Paragraph({
      children: [
        new TextRun({
          text: '目录',
          bold: true,
          size: 32,
          font: 'SimHei',
        }),
      ],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
    })
  )

  // Chapter listings in TOC
  for (const ch of book.chapters) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `第${ch.order}章  ${ch.title}`,
            size: 24,
          }),
        ],
        spacing: { after: 100 },
      })
    )
  }

  // Page break after TOC
  children.push(
    new Paragraph({
      children: [new PageBreak()],
    })
  )

  // Each chapter as its own content with page break before
  for (let i = 0; i < book.chapters.length; i++) {
    const ch = book.chapters[i]

    if (i > 0) {
      children.push(
        new Paragraph({
          children: [new PageBreak()],
        })
      )
    }

    // Chapter title
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `第${ch.order}章  ${ch.title}`,
            bold: true,
            size: 32,
            font: 'SimHei',
          }),
        ],
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 300 },
      })
    )

    // Chapter content
    const contentParagraphs = htmlToDocxParagraphs(ch.contentHtml)
    for (const p of contentParagraphs) {
      children.push(p)
    }
  }

  // Worldview appendix (optional)
  if (options.includeWorldview && book.worldview.length > 0) {
    children.push(
      new Paragraph({
        children: [new PageBreak()],
      })
    )

    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: '附录：世界观设定',
            bold: true,
            size: 32,
            font: 'SimHei',
          }),
        ],
        heading: HeadingLevel.HEADING_1,
        alignment: AlignmentType.CENTER,
        spacing: { after: 400 },
      })
    )

    for (const section of book.worldview) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `【${section.type}】`,
              bold: true,
              size: 26,
            }),
          ],
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 150 },
        })
      )

      for (const entry of section.entries) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `◆ ${entry.name}`,
                bold: true,
                size: 22,
              }),
            ],
            spacing: { before: 100, after: 50 },
          })
        )

        if (entry.notes) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: entry.notes,
                  size: 22,
                }),
              ],
              spacing: { after: 50 },
            })
          )
        }

        const attrPairs = Object.entries(entry.attributes)
        for (const [key, value] of attrPairs) {
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${key}: ${value}`,
                  size: 22,
                }),
              ],
              indent: { left: 360 },
            })
          )
        }
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: children as any,
      },
    ],
  })

  return Packer.toBlob(doc)
}
