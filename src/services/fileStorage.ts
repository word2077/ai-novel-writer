import type { Project, Chapter, WorldEntry, ChapterSummary, KeyEvent, OutlineNode, VolumeChapterPlan } from '@/types'
import type { DailyStat } from '@/services/db'
import {
  getProject, getChapters, getWorldview, getSummaries, getKeyEvents, getOutlineNodes,
  getVolumePlan, getDailyStats,
  saveProject, saveChapter, saveWorldEntry, saveSummary, saveKeyEvent, saveOutlineNode, saveVolumePlan, saveDailyStat,
  deleteProject,
} from '@/services/db'

export interface ProjectSnapshot {
  version: number
  exportedAt: number
  project: Project
  chapters: Chapter[]
  worldview: WorldEntry[]
  summaries: ChapterSummary[]
  keyEvents: KeyEvent[]
  outline: OutlineNode[]
  volumePlan: VolumeChapterPlan | null
  dailyStats: DailyStat[]
}

export function isElectron(): boolean {
  return typeof window !== 'undefined' && window.electronAPI?.isElectron === true
}

export async function createProjectSnapshot(projectId: string): Promise<string> {
  const project = await getProject(projectId)
  if (!project) throw new Error('项目不存在')

  const [chapters, worldview, summaries, keyEvents, outline, volumePlan, dailyStats] =
    await Promise.all([
      getChapters(projectId),
      getWorldview(projectId),
      getSummaries(projectId),
      getKeyEvents(projectId),
      getOutlineNodes(projectId),
      getVolumePlan(projectId),
      getDailyStats(projectId),
    ])

  const snapshot: ProjectSnapshot = {
    version: 1,
    exportedAt: Date.now(),
    project,
    chapters,
    worldview,
    summaries,
    keyEvents,
    outline,
    volumePlan,
    dailyStats,
  }

  return JSON.stringify(snapshot, null, 2)
}

export async function saveProjectToFolder(folderPath: string, snapshotJson: string): Promise<void> {
  if (!isElectron()) throw new Error('本地文件保存仅在桌面应用中可用')
  await window.electronAPI!.saveFile(`${folderPath}/project.json`, snapshotJson)
}

export async function loadProjectFromFolder(folderPath: string): Promise<ProjectSnapshot> {
  if (!isElectron()) throw new Error('本地文件加载仅在桌面应用中可用')
  const data = await window.electronAPI!.readFile(`${folderPath}/project.json`)
  return JSON.parse(data) as ProjectSnapshot
}

export async function selectProjectFolder(): Promise<string | null> {
  if (!isElectron()) return null
  return window.electronAPI!.selectFolder()
}

export async function restoreSnapshotToDB(snapshot: ProjectSnapshot): Promise<void> {
  const existing = await getProject(snapshot.project.id)
  if (existing) {
    await deleteProject(snapshot.project.id)
  }
  await saveProject(snapshot.project)
  for (const ch of snapshot.chapters) await saveChapter(ch)
  for (const w of snapshot.worldview) await saveWorldEntry(w)
  for (const s of snapshot.summaries) await saveSummary(s)
  for (const k of snapshot.keyEvents) await saveKeyEvent(k)
  for (const o of snapshot.outline) await saveOutlineNode(o)
  if (snapshot.volumePlan) await saveVolumePlan(snapshot.volumePlan)
  for (const d of snapshot.dailyStats) await saveDailyStat(d)
}
