import { useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { useStatsStore } from '@/stores/statsStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { getProject } from '@/services/db'
import { useResizable } from '@/hooks/useResizable'
import { createProjectSnapshot, isElectron } from '@/services/fileStorage'
import type { EditorRef } from '@/components/editor/WritingEditor'
import LeftSidebar from './LeftSidebar'
import CenterEditor from './CenterEditor'
import RightPanel from './RightPanel'
import ResizeHandle from '@/components/shared/ResizeHandle'

export default function Workspace() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentProject, currentChapter, setCurrentProject, loadChapters } = useProjectStore()
  const { loadWorldview, loadSummaries, loadKeyEvents } = useMemoryStore()
  const { loadOutline } = useOutlineStore()
  const { load: loadSettings } = useSettingsStore()
  const { loadStats } = useStatsStore()

  const leftResize = useResizable('left', 'sidebar-left-width', { initial: 240, min: 180, max: 500 })
  const rightResize = useResizable('right', 'sidebar-right-width', { initial: 320, min: 180, max: 500 })
  const editorRef = useRef<EditorRef>(null)

  const getEditorSelection = useCallback(() => {
    return editorRef.current?.getSelection() ?? null
  }, [])

  const replaceEditorSelection = useCallback((from: number, to: number, text: string) => {
    editorRef.current?.replaceSelection(from, to, text)
  }, [])

  useEffect(() => {
    if (!id) return
    loadSettings()
    getProject(id).then((p) => {
      if (!p) { navigate('/'); return }
      setCurrentProject(p)
      loadChapters(p.id)
      loadWorldview(p.id)
      loadSummaries(p.id)
      loadKeyEvents(p.id)
      loadOutline(p.id)
      loadStats(p.id)
    })
  }, [id, setCurrentProject, loadChapters, loadWorldview, loadSummaries, loadKeyEvents, loadOutline, loadSettings, loadStats, navigate])

  // Auto backup listener (Electron only)
  useEffect(() => {
    if (!isElectron()) return
    const cleanup = window.electronAPI!.onBackupTrigger(async () => {
      try {
        const settings = useSettingsStore.getState()
        if (!settings.backupEnabled || !settings.backupFolder || !currentProject) return
        const snapshot = await createProjectSnapshot(currentProject.id)
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
        const backupPath = `${settings.backupFolder}/backup-${currentProject.name}-${timestamp}.json`
        await window.electronAPI!.saveFile(backupPath, snapshot)
        console.log('[AutoBackup] 备份成功:', backupPath)
      } catch (err) {
        console.error('[AutoBackup] 备份失败:', err)
      }
    })
    return cleanup
  }, [currentProject])

  if (!currentProject) {
    return <div className="min-h-screen bg-[var(--bg-app)] flex items-center justify-center text-[var(--text-tertiary)]">加载中...</div>
  }

  return (
    <div className="h-screen flex bg-[var(--bg-app)] overflow-hidden">
      <LeftSidebar width={leftResize.width} />
      <ResizeHandle onMouseDown={leftResize.onMouseDown} isDragging={leftResize.isDragging} />
      <main className="flex-1 flex flex-col min-w-0">
        {currentChapter ? (
          <CenterEditor ref={editorRef} />
        ) : (
          <div className="flex-1 flex items-center justify-center text-[var(--text-muted)]">
            <div className="text-center">
              <p className="text-lg mb-2">欢迎创作《{currentProject.name}》</p>
              <p>从左侧大纲或章节列表中选择一个章节开始写作</p>
            </div>
          </div>
        )}
      </main>
      <ResizeHandle onMouseDown={rightResize.onMouseDown} isDragging={rightResize.isDragging} />
      <RightPanel
        width={rightResize.width}
        getEditorSelection={getEditorSelection}
        replaceEditorSelection={replaceEditorSelection}
      />
    </div>
  )
}
