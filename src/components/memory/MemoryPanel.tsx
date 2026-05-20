import { useState } from 'react'
import { useMemoryStore } from '@/stores/memoryStore'
import { useProjectStore } from '@/stores/projectStore'
import { generateChapterSummary, extractKeyEvents } from '@/services/memory'
import WorldviewCard from '@/components/worldview/WorldviewCard'
import type { ChapterSummary, KeyEvent, WorldEntry } from '@/types'

export default function MemoryPanel() {
  const { currentProject, currentChapter } = useProjectStore()
  const {
    worldview, summaries, keyEvents, currentContext,
    addWorldEntry, updateWorldEntry, removeWorldEntry,
    addSummary, removeSummary,
    addKeyEvent, removeKeyEvent,
  } = useMemoryStore()
  const [apiKey] = useState(() => localStorage.getItem('ds_api_key') || '')
  const [activeTab, setActiveTab] = useState<'context' | 'worldview' | 'events'>('context')
  const [generating, setGenerating] = useState(false)
  const [showAddEntry, setShowAddEntry] = useState(false)
  const [newEntry, setNewEntry] = useState({ name: '', type: 'character' as WorldEntry['type'], notes: '' })

  // ─── Generate Summary + Events ─────────────────────────
  const handleGenerateMemory = async () => {
    if (!apiKey || !currentProject || !currentChapter) return
    setGenerating(true)

    try {
      // Generate summary
      const summary = await generateChapterSummary({
        apiKey,
        chapter: currentChapter,
        projectStyle: currentProject.stylePrompt,
      })

      const existingSummary = summaries.find((s) => s.chapterId === currentChapter.id)
      const summaryEntry: ChapterSummary = {
        id: existingSummary?.id || crypto.randomUUID(),
        chapterId: currentChapter.id,
        projectId: currentProject.id,
        chapterTitle: currentChapter.title,
        chapterOrder: currentChapter.order,
        summary,
        keywords: [],
        createdAt: Date.now(),
      }
      await addSummary(summaryEntry)

      // Extract key events
      const events = await extractKeyEvents({
        apiKey,
        chapter: currentChapter,
        projectStyle: currentProject.stylePrompt,
      })

      for (const evt of events) {
        const eventEntry: KeyEvent = {
          id: crypto.randomUUID(),
          projectId: currentProject.id,
          chapterId: currentChapter.id,
          title: evt.title,
          description: evt.description,
          importance: evt.importance,
          createdAt: Date.now(),
        }
        await addKeyEvent(eventEntry)
      }

    } catch (err) {
      console.error('Memory generation failed:', err)
    } finally {
      setGenerating(false)
    }
  }

  // ─── Add World Entry ───────────────────────────────────
  const handleAddWorldEntry = async () => {
    if (!newEntry.name.trim() || !currentProject) return
    const entry: WorldEntry = {
      id: crypto.randomUUID(),
      projectId: currentProject.id,
      type: newEntry.type,
      name: newEntry.name.trim(),
      attributes: {},
      notes: newEntry.notes.trim(),
      tags: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    await addWorldEntry(entry)
    setNewEntry({ name: '', type: 'character', notes: '' })
    setShowAddEntry(false)
  }

  const typeLabels: Record<string, string> = {
    character: '人物', location: '地点', faction: '势力',
    item: '物品', concept: '概念', event: '事件',
  }

  return (
    <div className="flex flex-col h-full">
      {/* Tabs */}
      <div className="flex border-b border-[var(--border-default)]">
        {(['context', 'worldview', 'events'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 text-xs font-medium transition-colors ${
              activeTab === tab
                ? 'text-[var(--accent)] border-b-2 border-[var(--accent)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}
          >
            {tab === 'context' ? '当前记忆' : tab === 'worldview' ? '世界观' : '摘要/事件'}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Tab: Context */}
        {activeTab === 'context' && (
          <div className="space-y-3">
            {currentContext ? (
              <>
                {currentContext.worldview && currentContext.worldview !== '（暂无世界观设定）' && (
                  <SectionCard title="L3 元记忆 · 世界观" color="purple">
                    <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans">
                      {currentContext.worldview}
                    </pre>
                  </SectionCard>
                )}

                {currentContext.outline && currentContext.outline !== '（暂无大纲）' && (
                  <SectionCard title="L2 情节记忆 · 大纲" color="indigo">
                    <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans">
                      {currentContext.outline}
                    </pre>
                  </SectionCard>
                )}

                {currentContext.keyEvents && (
                  <SectionCard title="L2 情节记忆 · 关键事件" color="blue">
                    <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans">
                      {currentContext.keyEvents}
                    </pre>
                  </SectionCard>
                )}

                {currentContext.recentSummaries && (
                  <SectionCard title="L1 上下文记忆 · 近期摘要" color="green">
                    <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans">
                      {currentContext.recentSummaries}
                    </pre>
                  </SectionCard>
                )}

                {currentContext.relatedExcerpts && (
                  <SectionCard title="L1 上下文记忆 · 历史检索" color="yellow">
                    <pre className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap font-sans">
                      {currentContext.relatedExcerpts}
                    </pre>
                  </SectionCard>
                )}

                {!currentContext.worldview && !currentContext.keyEvents &&
                 !currentContext.recentSummaries && !currentContext.relatedExcerpts && (
                  <p className="text-xs text-[var(--text-muted)] text-center py-8">
                    暂无记忆上下文。执行一次 AI 续写或手动生成摘要。
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-[var(--text-muted)] text-center py-8">
                点击右侧「AI 续写」执行后，这里将显示 AI 使用的记忆上下文。
              </p>
            )}
          </div>
        )}

        {/* Tab: Worldview */}
        {activeTab === 'worldview' && (
          <div className="space-y-3">
            <button
              onClick={() => setShowAddEntry(true)}
              className="w-full py-1.5 text-xs rounded bg-[var(--accent)]/20 text-[var(--accent)]
                         hover:bg-[var(--accent)]/40 transition-colors"
            >
              + 添加入口
            </button>

            {worldview.length === 0 && (
              <p className="text-xs text-[var(--text-muted)] text-center py-4">
                暂无世界观设定。添加人物、地点、势力等来丰富你的世界。
              </p>
            )}

            <div className="space-y-2">
              {worldview.map((entry) => (
                <WorldviewCard
                  key={entry.id}
                  entry={entry}
                  onUpdate={(id, updates) => updateWorldEntry(id, updates)}
                  onDelete={removeWorldEntry}
                />
              ))}
            </div>
          </div>
        )}

        {/* Tab: Events & Summaries */}
        {activeTab === 'events' && (
          <div className="space-y-4">
            {/* Generate button */}
            <button
              onClick={handleGenerateMemory}
              disabled={!apiKey || !currentChapter || generating}
              className="w-full py-1.5 text-xs rounded bg-[var(--accent)]/20 text-[var(--accent)]
                         hover:bg-[var(--accent)]/40 transition-colors disabled:opacity-40"
            >
              {generating ? '生成中...' : `为"${currentChapter?.title || '当前章'}"生成摘要与事件`}
            </button>

            {/* Summaries */}
            {summaries.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-[var(--text-tertiary)] mb-2">章节摘要 ({summaries.length})</h4>
                {summaries.map((s) => (
                  <div
                    key={s.id}
                    className="bg-[var(--bg-surface)]/50 border border-[var(--border-subtle)]/50 rounded-lg p-2.5 mb-2 group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-[var(--text-secondary)]">{s.chapterTitle}</span>
                      <button
                        onClick={() => removeSummary(s.id)}
                        className="text-[var(--text-muted)] hover:text-red-400 transition-colors
                                   opacity-0 group-hover:opacity-100"
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)] line-clamp-3">{s.summary}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Key Events */}
            {keyEvents.length > 0 && (
              <div>
                <h4 className="text-xs font-medium text-[var(--text-tertiary)] mb-2">关键事件 ({keyEvents.length})</h4>
                {keyEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="bg-[var(--bg-surface)]/50 border border-[var(--border-subtle)]/50 rounded-lg p-2.5 mb-2 group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] ${
                          evt.importance === 'major' ? 'text-yellow-400' : 'text-[var(--text-muted)]'
                        }`}>
                          {evt.importance === 'major' ? '★' : '·'}
                        </span>
                        <span className="text-xs font-medium text-[var(--text-secondary)]">{evt.title}</span>
                      </div>
                      <button
                        onClick={() => removeKeyEvent(evt.id)}
                        className="text-[var(--text-muted)] hover:text-red-400 transition-colors
                                   opacity-0 group-hover:opacity-100"
                      >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M18 6L6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <p className="text-xs text-[var(--text-tertiary)]">{evt.description}</p>
                  </div>
                ))}
              </div>
            )}

            {summaries.length === 0 && keyEvents.length === 0 && (
              <p className="text-xs text-[var(--text-muted)] text-center py-4">
                还没有章节摘要或关键事件。写完一章后，点击上方按钮自动生成。
              </p>
            )}
          </div>
        )}
      </div>

      {/* Add World Entry Modal */}
      {showAddEntry && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-5 w-[380px]">
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">添加世界观入口</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-[var(--text-tertiary)] mb-1 block">类型</label>
                <select
                  value={newEntry.type}
                  onChange={(e) => setNewEntry({ ...newEntry, type: e.target.value as WorldEntry['type'] })}
                  className="w-full px-2 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded
                             text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {Object.entries(typeLabels).map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[var(--text-tertiary)] mb-1 block">名称 *</label>
                <input
                  type="text"
                  value={newEntry.name}
                  onChange={(e) => setNewEntry({ ...newEntry, name: e.target.value })}
                  placeholder="例如：张三"
                  className="w-full px-2 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded
                             text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs text-[var(--text-tertiary)] mb-1 block">备注</label>
                <textarea
                  value={newEntry.notes}
                  onChange={(e) => setNewEntry({ ...newEntry, notes: e.target.value })}
                  placeholder="性格、背景、外貌等"
                  rows={3}
                  className="w-full px-2 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded
                             text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none"
                />
              </div>
            </div>
            <div className="flex gap-3 justify-end mt-4">
              <button
                onClick={() => setShowAddEntry(false)}
                className="px-4 py-1.5 text-sm rounded bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/80 transition-colors"
              >
                取消
              </button>
              <button
                onClick={handleAddWorldEntry}
                disabled={!newEntry.name.trim()}
                className="px-4 py-1.5 text-sm rounded bg-[var(--accent)] text-[var(--text-primary)] hover:bg-[var(--accent-dark)]
                           transition-colors disabled:opacity-50"
              >
                添加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Section Card ────────────────────────────────────────
function SectionCard({ title, color, children }: {
  title: string; color: string; children: React.ReactNode
}) {
  const borderColors: Record<string, string> = {
    purple: 'border-purple-500/30',
    blue: 'border-blue-500/30',
    green: 'border-green-500/30',
    yellow: 'border-yellow-500/30',
  }
  const textColors: Record<string, string> = {
    purple: 'text-purple-400',
    blue: 'text-blue-400',
    green: 'text-green-400',
    yellow: 'text-yellow-400',
  }

  return (
    <div className={`bg-[var(--bg-surface)]/30 border ${borderColors[color]} rounded-lg overflow-hidden`}>
      <div className={`px-2.5 py-1.5 border-b ${borderColors[color]}`}>
        <span className={`text-[10px] font-medium ${textColors[color]}`}>{title}</span>
      </div>
      <div className="p-2.5 max-h-48 overflow-y-auto">
        {children}
      </div>
    </div>
  )
}
