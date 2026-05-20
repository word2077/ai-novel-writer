import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { useSettingsStore } from '@/stores/settingsStore'
import ProjectCreate from './ProjectCreate'
import SettingsModal from '@/components/settings/SettingsModal'
import { deleteProject } from '@/services/db'
import { useToast } from '@/components/shared/Toast'
import { isElectron, selectProjectFolder, loadProjectFromFolder, restoreSnapshotToDB } from '@/services/fileStorage'

export default function ProjectList() {
  const { projects, loadProjects, removeProject } = useProjectStore()
  const loadSettings = useSettingsStore((s) => s.load)
  const [showCreate, setShowCreate] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [openingLocal, setOpeningLocal] = useState(false)
  const { toast } = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    loadProjects()
    loadSettings()
  }, [loadProjects, loadSettings])

  const handleDelete = async (id: string) => {
    await deleteProject(id)
    removeProject(id)
    setDeleteId(null)
  }

  const handleOpenLocalProject = async () => {
    setOpeningLocal(true)
    try {
      const folder = await selectProjectFolder()
      if (!folder) return
      const snapshot = await loadProjectFromFolder(folder)
      await restoreSnapshotToDB(snapshot)
      await loadProjects()
      toast('success', `已从文件夹加载项目「${snapshot.project.name}」`)
    } catch (err) {
      toast('error', `加载失败: ${err instanceof Error ? err.message : '未知错误'}`)
    } finally {
      setOpeningLocal(false)
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex flex-col items-center justify-center p-8">
      <div className="w-full max-w-3xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl font-bold text-[var(--text-primary)]">AI小说创作助手</h1>
          <button
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition-colors"
            title="全局设置"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
          </button>
        </div>
        <p className="text-[var(--text-tertiary)] mb-8">用AI辅助创作长中篇小说，保持世界观与情节的连贯性</p>

        {/* Open local project (Electron only) */}
        {isElectron() && (
          <div className="mb-4">
            <button
              onClick={handleOpenLocalProject}
              disabled={openingLocal}
              className="px-4 py-2 rounded-lg bg-[var(--accent)]/20 text-[var(--accent)]
                         hover:bg-[var(--accent)]/40 transition-colors disabled:opacity-40 text-sm">
              {openingLocal ? '加载中...' : '📂 打开本地项目'}
            </button>
          </div>
        )}

        {/* Project cards */}
        {projects.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {projects.map((p) => (
              <div key={p.id}
                onClick={() => navigate(`/project/${p.id}`)}
                className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-5 cursor-pointer
                           hover:border-[var(--accent)]/50 transition-all group">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                      {p.name}</h3>
                    <p className="text-sm text-[var(--text-muted)] mt-1">作者: {p.author || '未署名'}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1 line-clamp-2">{p.stylePrompt || '未设定风格'}</p>
                    <p className="text-xs text-[var(--text-muted)] mt-1">
                      {new Date(p.updatedAt).toLocaleDateString('zh-CN')}
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteId(p.id) }}
                    className="p-1 text-[var(--text-muted)] hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {projects.length === 0 && (
          <div className="text-center py-16 text-[var(--text-muted)]">
            <p className="text-lg mb-2">还没有创作项目</p>
            <p>点击下方按钮开始你的第一部小说</p>
          </div>
        )}

        <button
          onClick={() => setShowCreate(true)}
          className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent)] text-[var(--text-primary)] rounded-lg transition-colors font-medium">
          + 创建新项目
        </button>
      </div>

      {showCreate && (
        <ProjectCreate onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); loadProjects() }} />
      )}
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}

      {deleteId && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-6 w-96">
            <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-2">确认删除</h3>
            <p className="text-[var(--text-tertiary)] mb-4">删除项目后，所有章节和设定将永久丢失。</p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteId(null)}
                className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]">取消</button>
              <button onClick={() => handleDelete(deleteId)}
                className="px-4 py-2 rounded-lg bg-red-600 text-[var(--text-primary)] hover:bg-red-500">确认删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
