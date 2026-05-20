import { useState } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { useToast } from '@/components/shared/Toast'
import { exportBook, type ExportFormat } from '@/services/export'

interface Props { onClose: () => void }

export default function ExportDialog({ onClose }: Props) {
  const { currentProject } = useProjectStore()
  const { toast } = useToast()
  const [format, setFormat] = useState<ExportFormat>('epub')
  const [includeCover, setIncludeCover] = useState(true)
  const [includeWorldview, setIncludeWorldview] = useState(true)
  const [includeTitlePage, setIncludeTitlePage] = useState(true)
  const [author, setAuthor] = useState(currentProject?.author || '')
  const [exporting, setExporting] = useState(false)

  const handleExport = async () => {
    if (!currentProject) return
    setExporting(true)
    try {
      await exportBook(currentProject.id, {
        format, includeCover, includeWorldview, includeTitlePage, author: author.trim() || '匿名',
      })
      toast('success', `${format.toUpperCase()} 导出成功`)
      onClose()
    } catch (err) {
      toast('error', `导出失败: ${err instanceof Error ? err.message : '未知错误'}`)
    } finally {
      setExporting(false)
    }
  }

  const formats: { value: ExportFormat; label: string; desc: string }[] = [
    { value: 'epub', label: 'EPUB 电子书', desc: '推荐格式，支持封面/目录/样式' },
    { value: 'docx', label: 'DOCX Word 文档', desc: '用 Word / WPS 打开编辑' },
    { value: 'txt', label: 'TXT 纯文本', desc: '通用格式，无样式' },
    { value: 'json', label: 'JSON 数据备份', desc: '完整项目数据，可重新导入' },
  ]

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-6 w-[460px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">导出项目</h2>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Format selection */}
        <div className="space-y-2 mb-4">
          <label className="text-sm text-[var(--text-tertiary)]">导出格式</label>
          <div className="grid grid-cols-2 gap-2">
            {formats.map((f) => (
              <button key={f.value}
                onClick={() => setFormat(f.value)}
                className={`text-left p-3 rounded-lg border transition-colors ${
                  format === f.value
                    ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                    : 'border-[var(--border-subtle)] hover:border-[var(--text-tertiary)]'
                }`}>
                <p className={`text-sm font-medium ${format === f.value ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)]'}`}>
                  {f.label}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{f.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Options (not for JSON) */}
        {format !== 'json' && (
          <div className="space-y-2 mb-4">
            <label className="text-sm text-[var(--text-tertiary)]">选项</label>
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={includeCover} onChange={(e) => setIncludeCover(e.target.checked)}
                  className="accent-[var(--accent)]" />
                包含封面
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={includeWorldview} onChange={(e) => setIncludeWorldview(e.target.checked)}
                  className="accent-[var(--accent)]" />
                包含世界观附录
              </label>
              <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input type="checkbox" checked={includeTitlePage} onChange={(e) => setIncludeTitlePage(e.target.checked)}
                  className="accent-[var(--accent)]" />
                包含标题页
              </label>
            </div>
          </div>
        )}

        {/* Author */}
        <div className="mb-4">
          <label className="text-sm text-[var(--text-tertiary)] mb-1 block">作者署名</label>
          <input
            type="text" value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="输入作者名"
            className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg
                       text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm
                       focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-end">
          <button onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:opacity-80 text-sm">
            取消
          </button>
          <button onClick={handleExport}
            disabled={exporting || !currentProject}
            className="px-6 py-2 rounded-lg bg-[var(--accent)] text-[var(--text-primary)] hover:bg-[var(--accent-dark)]
                       transition-colors disabled:opacity-40 text-sm font-medium">
            {exporting ? '生成中...' : '下载导出文件'}
          </button>
        </div>
      </div>
    </div>
  )
}
