import { useState } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { saveChapter, deleteChapter } from '@/services/db'
import type { Chapter } from '@/types'

export default function ChapterList() {
  const {
    chapters, currentChapter, currentProject,
    addChapter, removeChapter, setCurrentChapter, updateChapterTitle,
  } = useProjectStore()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  const handleNewChapter = async () => {
    if (!currentProject) return
    const now = Date.now()
    const chapter: Chapter = {
      id: crypto.randomUUID(),
      projectId: currentProject.id,
      title: `第${chapters.length + 1}章`,
      order: chapters.length,
      content: '',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    }
    await saveChapter(chapter)
    addChapter(chapter)
    setCurrentChapter(chapter)
  }

  const handleSelect = (chapter: Chapter) => {
    // Save current chapter first if needed
    setCurrentChapter(chapter)
  }

  const handleDelete = async (id: string) => {
    await deleteChapter(id)
    removeChapter(id)
  }

  const handleStartRename = (chapter: Chapter) => {
    setEditingId(chapter.id)
    setEditTitle(chapter.title)
  }

  const handleFinishRename = async (id: string) => {
    if (editTitle.trim()) {
      const chapter = chapters.find(c => c.id === id)
      if (chapter) {
        const updated = { ...chapter, title: editTitle.trim(), updatedAt: Date.now() }
        await saveChapter(updated)
        updateChapterTitle(id, editTitle.trim())
      }
    }
    setEditingId(null)
  }

  const wordCount = (content: string) => {
    // Rough Chinese character count
    const text = content.replace(/\s/g, '')
    return text.length
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <div className="p-3 border-b border-gray-800 flex items-center justify-between">
        <span className="text-xs text-gray-500">
          章节 ({chapters.length})
        </span>
        <button
          onClick={handleNewChapter}
          className="text-xs px-2 py-1 rounded bg-indigo-600/20 text-indigo-400
                     hover:bg-indigo-600/40 transition-colors"
        >
          + 新建
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {chapters.map((ch) => (
          <div
            key={ch.id}
            onClick={() => handleSelect(ch)}
            className={`group px-3 py-2.5 border-b border-gray-800/50 cursor-pointer transition-colors
              ${currentChapter?.id === ch.id
                ? 'bg-indigo-600/10 border-l-2 border-l-indigo-500'
                : 'hover:bg-gray-800/50 border-l-2 border-l-transparent'
              }`}
          >
            <div className="flex items-center justify-between">
              {editingId === ch.id ? (
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onBlur={() => handleFinishRename(ch.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleFinishRename(ch.id)
                    if (e.key === 'Escape') setEditingId(null)
                  }}
                  className="text-sm font-medium bg-gray-800 text-white px-1 py-0.5 rounded
                             focus:outline-none focus:ring-1 focus:ring-indigo-500 w-full"
                  autoFocus
                  onClick={(e) => e.stopPropagation()}
                />
              ) : (
                <>
                  <span className="text-sm text-gray-300 truncate flex-1 min-w-0">
                    {ch.title}
                  </span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                    <button
                      onClick={(e) => { e.stopPropagation(); handleStartRename(ch) }}
                      className="p-1 text-gray-600 hover:text-gray-300 transition-colors"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(ch.id) }}
                      className="p-1 text-gray-600 hover:text-red-500 transition-colors"
                    >
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                      </svg>
                    </button>
                  </div>
                </>
              )}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                ch.status === 'completed'
                  ? 'bg-green-900/40 text-green-400'
                  : 'bg-yellow-900/40 text-yellow-400'
              }`}>
                {ch.status === 'completed' ? '已完成' : '草稿'}
              </span>
              <span className="text-[10px] text-gray-600">{wordCount(ch.content)}字</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
