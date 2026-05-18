import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { getProject } from '@/services/db'
import Sidebar from './Sidebar'
import ContextPanel from './ContextPanel'
import WritingEditor from '@/components/editor/WritingEditor'

export default function AppLayout() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentProject, currentChapter, setCurrentProject, loadChapters } = useProjectStore()
  const { loadWorldview, loadSummaries, loadKeyEvents } = useMemoryStore()
  const { loadOutline } = useOutlineStore()

  useEffect(() => {
    if (!id) return
    getProject(id).then((p) => {
      if (!p) { navigate('/'); return }
      setCurrentProject(p)
      loadChapters(p.id)
      // Load memory & outline data
      loadWorldview(p.id)
      loadSummaries(p.id)
      loadKeyEvents(p.id)
      loadOutline(p.id)
    })
  }, [id, setCurrentProject, loadChapters, loadWorldview, loadSummaries, loadKeyEvents, loadOutline, navigate])

  if (!currentProject) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-400">
        加载中...
      </div>
    )
  }

  return (
    <div className="h-screen flex bg-gray-950 overflow-hidden">
      <Sidebar />
      <main className="flex-1 flex flex-col min-w-0">
        {currentChapter ? (
          <WritingEditor />
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <p className="text-lg mb-2">欢迎创作《{currentProject.name}》</p>
              <p>从左侧边栏新建或选择一个章节开始写作</p>
            </div>
          </div>
        )}
      </main>
      <ContextPanel />
    </div>
  )
}
