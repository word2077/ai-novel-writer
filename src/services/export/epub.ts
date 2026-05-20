import JSZip from 'jszip'
import type { BookData, ExportOptions } from './types'


function wrapXhtml(title: string, bodyContent: string, cssPath: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="zh-CN" lang="zh-CN">
<head>
  <title>${escapeXml(title)}</title>
  <link rel="stylesheet" type="text/css" href="${cssPath}"/>
</head>
<body>
${bodyContent}
</body>
</html>`
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function generateEpub(book: BookData, options: ExportOptions): Promise<Blob> {
  const zip = new JSZip()

  // mimetype (first entry, uncompressed)
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

  // META-INF/container.xml
  zip.folder('META-INF')!.file('container.xml', `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`)

  const chapterFiles: string[] = []
  const opfItems: string[] = []
  const spineItems: string[] = []
  const navPoints: string[] = []

  const openId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '_')

  // Styles
  const cssContent = `
body { font-family: "Songti SC", "Noto Serif CJK SC", serif; line-height: 1.8; margin: 2em; color: #222; }
h1 { font-size: 1.8em; text-align: center; margin: 1.5em 0 1em; page-break-before: always; }
h2 { font-size: 1.4em; margin: 1.2em 0 0.6em; }
h3 { font-size: 1.2em; margin: 1em 0 0.5em; }
p { margin: 0.7em 0; text-indent: 2em; }
blockquote { margin: 1em 2em; padding: 0.5em 1em; border-left: 3px solid #999; color: #555; font-style: italic; }
strong, b { font-weight: bold; }
em, i { font-style: italic; }
.cover { text-align: center; padding: 4em 2em; page-break-after: always; }
.cover h1 { font-size: 2.5em; page-break-before: auto; margin-top: 3em; }
.cover .author { font-size: 1.2em; margin-top: 2em; color: #555; }
.toc { page-break-after: always; }
.toc h1 { page-break-before: auto; text-align: center; }
.toc ul { list-style: none; padding: 0; }
.toc li { margin: 0.5em 0; }
.toc a { text-decoration: none; color: #222; }
`
  zip.folder('OEBPS')!.file('styles.css', cssContent)

  // Cover page
  if (options.includeCover) {
    const coverHtml = `<div class="cover">
<h1>${escapeXml(book.title)}</h1>
<p class="author">${escapeXml(book.author || '')}</p>
${book.stylePrompt ? `<p style="margin-top:3em;font-size:0.9em;color:#999;">${escapeXml(book.stylePrompt)}</p>` : ''}
</div>`
    zip.folder('OEBPS')!.file('cover.xhtml', wrapXhtml('封面', coverHtml, 'styles.css'))
    chapterFiles.push('cover.xhtml')
    opfItems.push(`<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`)
    spineItems.push(`<itemref idref="cover" linear="yes"/>`)
  }

  // Chapters
  for (let i = 0; i < book.chapters.length; i++) {
    const ch = book.chapters[i]
    const chId = openId(`ch${ch.order}`)
    const fileName = `chapter-${String(ch.order).padStart(3, '0')}.xhtml`
    chapterFiles.push(fileName)

    // Clean TipTap HTML for XHTML compatibility
    let cleanedHtml = ch.contentHtml
      .replace(/<br\s*\/?>/gi, '<br/>')
      .replace(/<hr\s*\/?>/gi, '<hr/>')
      .replace(/<img\s+([^>]*?)\/?>/gi, '<img $1/>')
      // Ensure self-closing tags are valid XHTML
      .replace(/&nbsp;/g, '&#160;')

    const bodyContent = `<h1>第${ch.order}章 ${escapeXml(ch.title)}</h1>
${cleanedHtml}`

    zip.folder('OEBPS')!.file(fileName, wrapXhtml(ch.title, bodyContent, 'styles.css'))
    opfItems.push(`<item id="${chId}" href="${fileName}" media-type="application/xhtml+xml"/>`)
    spineItems.push(`<itemref idref="${chId}"/>`)

    navPoints.push(`<navPoint id="nav-${chId}" playOrder="${i + 2}">
  <navLabel><text>第${ch.order}章 ${escapeXml(ch.title)}</text></navLabel>
  <content src="${fileName}"/>
</navPoint>`)
  }

  // Table of contents page
  const tocLinks = book.chapters.map((ch) => {
    const fileName = `chapter-${String(ch.order).padStart(3, '0')}.xhtml`
    return `<li><a href="${fileName}">第${ch.order}章 ${escapeXml(ch.title)}</a></li>`
  }).join('\n')

  const tocHtml = `<div class="toc">
<h1>目录</h1>
<ul>
${tocLinks}
</ul>
</div>`
  zip.folder('OEBPS')!.file('toc.xhtml', wrapXhtml('目录', tocHtml, 'styles.css'))
  opfItems.push(`<item id="toc" href="toc.xhtml" media-type="application/xhtml+xml"/>`)
  spineItems.unshift(`<itemref idref="toc" linear="yes"/>`)

  // NCX
  const ncxContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE ncx PUBLIC "-//NISO//DTD ncx 2005-1//EN" "http://www.daisy.org/z3986/2005/ncx-2005-1.dtd">
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(book.title)}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(book.title)}</text></docTitle>
  <navMap>
    <navPoint id="nav-toc" playOrder="1">
      <navLabel><text>目录</text></navLabel>
      <content src="toc.xhtml"/>
    </navPoint>
${navPoints.join('\n')}
  </navMap>
</ncx>`
  zip.folder('OEBPS')!.file('toc.ncx', ncxContent)
  opfItems.push(`<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`)

  // OPF
  const manifestItems = [
    `<item id="css" href="styles.css" media-type="text/css"/>`,
    ...chapterFiles.map((f) => {
      if (f === 'cover.xhtml') return `<item id="cover" href="cover.xhtml" media-type="application/xhtml+xml"/>`
      const ch = book.chapters.find(c => f === `chapter-${String(c.order).padStart(3, '0')}.xhtml`)
      if (ch) return `<item id="${openId(`ch${ch.order}`)}" href="${f}" media-type="application/xhtml+xml"/>`
      return ''
    }).filter(Boolean),
    `<item id="toc" href="toc.xhtml" media-type="application/xhtml+xml"/>`,
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ]

  const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="book-id" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(book.title)}</dc:title>
    <dc:creator>${escapeXml(book.author || '未知')}</dc:creator>
    <dc:language>zh-CN</dc:language>
    <dc:identifier id="book-id">urn:uuid:${generateUUID()}</dc:identifier>
  </metadata>
  <manifest>
${manifestItems.join('\n')}
  </manifest>
  <spine toc="ncx">
${spineItems.join('\n')}
  </spine>
</package>`

  zip.folder('OEBPS')!.file('content.opf', contentOpf)

  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' })
  return blob
}

function generateUUID(): string {
  // Simple RFC 4122 v4 UUID generator
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}
