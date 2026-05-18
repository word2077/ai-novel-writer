import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import ChapterList from '@/components/project/ChapterList'
import OutlineTree from '@/components/outline/OutlineTree'

export default function Sidebar() {
  const { currentProject, setCurrentProject, setCurrentChapter } = useProjectStore()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<'chapters' | 'outline'>('chapters')

  const handleBack = () => {
    setCurrentProject(null)
    setCurrentChapter(null)
    navigate('/')
  }

  return (
    <aside className="w-[280px] bg-gray-900 border-r border-gray-800 flex flex-col flex-shrink-0 select-none">
      {/* Project header */}
      <div className="p-4 border-b border-gray-800 flex items-center gap-3">
        <button
          onClick={handleBack}
          className="text-gray-500 hover:text-gray-300 transition-colors"
          title="返回项目列表"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-white truncate">
            {currentProject?.name}
          </h2>
          <p className="text-xs text-gray-500">{(currentProject?.stylePrompt?.slice(0, 20) || '')}</p>
        </div>
      </div>

      {/* Tabs: Chapters / Outline */}
      <div className="flex border-b border-gray-800">
        <button
          onClick={() => setActiveTab('chapters')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            activeTab === 'chapters'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-gray-800/30'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          章节
        </button>
        <button
          onClick={() => setActiveTab('outline')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            activeTab === 'outline'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-gray-800/30'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          大纲
        </button>
      </div>

      {activeTab === 'chapters' ? <ChapterList /> : <OutlineTree />}
    </aside>
  )
}
