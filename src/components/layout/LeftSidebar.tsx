import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { saveChapter } from '@/services/db'
import type { WorldEntry, OutlineNode } from '@/types'

export default function LeftSidebar({ width = 240 }: { width?: number }) {
  const { currentProject, chapters, currentChapter, setCurrentProject, setCurrentChapter, addChapter } = useProjectStore()
  const { worldview } = useMemoryStore()
  const { nodes: outlineNodes, updateNode } = useOutlineStore()
  const navigate = useNavigate()

  const [view, setView] = useState<'worldview' | 'outline'>('outline')
  const [selectedEntry, setSelectedEntry] = useState<WorldEntry | null>(null)

  const worldviewGroups = worldview.reduce<Record<string, WorldEntry[]>>((acc, entry) => {
    if (!acc[entry.type]) acc[entry.type] = []
    acc[entry.type].push(entry)
    return acc
  }, {})

  const rootOutlineNodes = outlineNodes.filter((n) => n.parentId === null).sort((a, b) => a.order - b.order)
  const getOutlineChildren = (parentId: string) =>
    outlineNodes.filter((n) => n.parentId === parentId).sort((a, b) => a.order - b.order)

  const handleBack = () => {
    setCurrentProject(null)
    setCurrentChapter(null)
    navigate('/')
  }

  const handleCreateChapterFromOutline = async (node: OutlineNode) => {
    if (!currentProject) return
    const now = Date.now()
    const ch = {
      id: crypto.randomUUID(),
      projectId: currentProject.id,
      title: node.title,
      order: chapters.length,
      content: '',
      status: 'draft' as const,
      createdAt: now,
      updatedAt: now,
    }
    await saveChapter(ch)
    addChapter(ch)
    await updateNode(node.id, { chapterId: ch.id })
    setCurrentChapter(ch)
  }

  const renderOutlineNode = (node: OutlineNode, depth: number) => {
    const children = getOutlineChildren(node.id)
    const isCurrent = currentChapter?.id === node.chapterId
    const icon = node.type === 'main' ? '⏺' : '└'

    return (
      <div key={node.id}>
        <div
          className={`flex items-center gap-1 py-1 px-2 cursor-pointer text-xs group transition-colors
            ${isCurrent ? 'bg-indigo-600/10 border-l-2 border-l-indigo-500' : 'border-l-2 border-l-transparent hover:bg-[var(--bg-surface)]/50'}`}
          style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => {
            if (node.chapterId) {
              const ch = chapters.find(c => c.id === node.chapterId)
              if (ch) setCurrentChapter(ch)
            }
          }}
        >
          <span>{icon}</span>
          <span className={`flex-1 truncate ${node.type === 'main' ? 'text-blue-400' : 'text-[var(--text-secondary)]'}`}>
            {node.title}
          </span>
          {!node.chapterId && (
            <button
              onClick={(e) => { e.stopPropagation(); handleCreateChapterFromOutline(node) }}
              className="opacity-0 group-hover:opacity-100 text-[var(--text-muted)] hover:text-blue-400"
              title="创建章节"
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                <path d="M14 2v6h6M12 18v-6M9 15h6" />
              </svg>
            </button>
          )}
        </div>
        {children.map((ch) => renderOutlineNode(ch, depth + 1))}
      </div>
    )
  }

  return (
    <aside className="bg-[var(--bg-panel)] border-r border-[var(--border-default)] flex flex-col flex-shrink-0 select-none" style={{ width }}>
      <div className="p-3 border-b border-[var(--border-default)] flex items-center gap-2">
        <button onClick={handleBack}
          className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors flex-shrink-0">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <h2 className="text-xs font-semibold text-[var(--text-primary)] truncate flex-1">{currentProject?.name}</h2>
      </div>

      <div className="flex border-b border-[var(--border-default)]">
        {(['outline', 'worldview'] as const).map((tab) => (
          <button key={tab}
            onClick={() => setView(tab)}
            className={`flex-1 py-1.5 text-[10px] font-medium transition-colors ${
              view === tab ? 'text-indigo-400 border-b border-indigo-500 bg-[var(--bg-surface)]/30' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}>
            {tab === 'outline' ? '大纲' : '世界观'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {view === 'outline' && (
          <div className="py-1">
            {rootOutlineNodes.length === 0 ? (
              <p className="text-[10px] text-[var(--text-muted)] text-center py-8 px-4">
                暂无大纲。在项目创建向导中规划故事线。
              </p>
            ) : (
              rootOutlineNodes.map((n) => renderOutlineNode(n, 0))
            )}
          </div>
        )}

        {view === 'worldview' && (
          <div className="p-2 space-y-2">
            {worldview.length === 0 ? (
              <p className="text-[10px] text-[var(--text-muted)] text-center py-8">
                暂无世界观。在项目创建向导中添加。
              </p>
            ) : (
              Object.entries(worldviewGroups).map(([type, entries]) => (
                <div key={type} className="bg-[var(--bg-surface)]/30 rounded-lg p-2">
                  <h3 className="text-[10px] font-medium text-[var(--text-tertiary)] mb-1.5">{type}</h3>
                  <div className="space-y-1">
                    {entries.map((entry) => (
                      <div key={entry.id}
                        className="text-[11px] text-[var(--text-secondary)] truncate hover:text-[var(--text-primary)] cursor-pointer"
                        onClick={() => setSelectedEntry(entry)}>
                        • {entry.name}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Worldview Entry Detail Popup */}
      {selectedEntry && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={() => setSelectedEntry(null)}>
          <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-5 w-[380px] max-h-[80vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-[var(--text-primary)]">{selectedEntry.name}</h3>
              <button onClick={() => setSelectedEntry(null)} className="text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <span className="text-xs text-[var(--text-muted)]">分类</span>
                <p className="text-sm text-[var(--text-secondary)]">{selectedEntry.type}</p>
              </div>
              {Object.keys(selectedEntry.attributes).length > 0 && (
                <div>
                  <span className="text-xs text-[var(--text-muted)]">属性</span>
                  <div className="mt-1 space-y-1">
                    {Object.entries(selectedEntry.attributes).map(([key, val]) => (
                      <div key={key} className="flex gap-2 text-sm">
                        <span className="text-[var(--text-muted)]">{key}:</span>
                        <span className="text-[var(--text-secondary)]">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {selectedEntry.notes && (
                <div>
                  <span className="text-xs text-[var(--text-muted)]">备注</span>
                  <p className="text-sm text-[var(--text-secondary)] whitespace-pre-wrap">{selectedEntry.notes}</p>
                </div>
              )}
              {selectedEntry.tags.length > 0 && (
                <div>
                  <span className="text-xs text-[var(--text-muted)]">标签</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {selectedEntry.tags.map((tag) => (
                      <span key={tag} className="text-xs px-2 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-tertiary)]">{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </aside>
  )
}
