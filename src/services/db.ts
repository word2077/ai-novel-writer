import { openDB, type IDBPDatabase } from 'idb'
import type { WorldEntry, ChapterSummary, KeyEvent, OutlineNode } from '@/types'

let dbInstance: IDBPDatabase | null = null

async function getDB() {
  if (dbInstance) return dbInstance

  dbInstance = await openDB('ai-novel-writer', 6, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('projects', { keyPath: 'id' })
        const chStore = db.createObjectStore('chapters', { keyPath: 'id' })
        chStore.createIndex('projectId', 'projectId')
        chStore.createIndex('order', 'order')
      }
      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains('worldview')) {
          const wv = db.createObjectStore('worldview', { keyPath: 'id' })
          wv.createIndex('projectId', 'projectId')
          wv.createIndex('type', 'type')
        }
        if (!db.objectStoreNames.contains('summaries')) {
          const s = db.createObjectStore('summaries', { keyPath: 'id' })
          s.createIndex('projectId', 'projectId')
          s.createIndex('chapterId', 'chapterId')
        }
        if (!db.objectStoreNames.contains('keyEvents')) {
          const k = db.createObjectStore('keyEvents', { keyPath: 'id' })
          k.createIndex('projectId', 'projectId')
        }
      }
      if (oldVersion < 3) {
        if (!db.objectStoreNames.contains('outline')) {
          const o = db.createObjectStore('outline', { keyPath: 'id' })
          o.createIndex('projectId', 'projectId')
          o.createIndex('parentId', 'parentId')
        }
      }
      if (oldVersion < 4) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' })
        }
      }
      if (oldVersion < 5) {
        if (!db.objectStoreNames.contains('volumePlans')) {
          const vp = db.createObjectStore('volumePlans', { keyPath: 'id' })
          vp.createIndex('projectId', 'projectId')
        }
      }
      if (oldVersion < 6) {
        if (!db.objectStoreNames.contains('dailyStats')) {
          const ds = db.createObjectStore('dailyStats', { keyPath: 'id' })
          ds.createIndex('projectId', 'projectId')
          ds.createIndex('date', 'date')
        }
      }
    },
  })

  return dbInstance
}

// ─── Projects ──────────────────────────────────────────
export async function getAllProjects() {
  const db = await getDB()
  return db.getAll('projects')
}
export async function getProject(id: string) {
  const db = await getDB()
  return db.get('projects', id)
}
export async function saveProject(project: {
  id: string; name: string; author: string; stylePrompt: string
  createdAt: number; updatedAt: number
}) {
  const db = await getDB()
  return db.put('projects', project)
}
export async function deleteProject(id: string) {
  const db = await getDB()
  const tx = db.transaction(
    ['projects', 'chapters', 'worldview', 'summaries', 'keyEvents', 'outline'],
    'readwrite'
  )
  for (const store of ['chapters', 'worldview', 'summaries', 'keyEvents', 'outline'] as const) {
    const keys = await tx.objectStore(store).index('projectId').getAllKeys(IDBKeyRange.only(id))
    for (const key of keys) await tx.objectStore(store).delete(key)
  }
  await tx.objectStore('projects').delete(id)
  await tx.done
}

// ─── Chapters ──────────────────────────────────────────
export async function getChapters(projectId: string) {
  const db = await getDB()
  const chs = await db.getAllFromIndex('chapters', 'projectId', projectId)
  return chs.sort((a, b) => a.order - b.order)
}
export async function getChapter(id: string) {
  const db = await getDB()
  return db.get('chapters', id)
}
export async function saveChapter(ch: {
  id: string; projectId: string; title: string; order: number
  content: string; status: 'draft' | 'completed'
  createdAt: number; updatedAt: number
}) {
  const db = await getDB()
  return db.put('chapters', ch)
}
export async function deleteChapter(id: string) {
  const db = await getDB()
  return db.delete('chapters', id)
}

// ─── Worldview ─────────────────────────────────────────
export async function getWorldview(projectId: string) {
  const db = await getDB()
  return db.getAllFromIndex('worldview', 'projectId', projectId)
}
export async function saveWorldEntry(entry: WorldEntry) {
  const db = await getDB()
  return db.put('worldview', entry)
}
export async function deleteWorldEntry(id: string) {
  const db = await getDB()
  return db.delete('worldview', id)
}

// ─── Summaries ─────────────────────────────────────────
export async function getSummaries(projectId: string) {
  const db = await getDB()
  const sums = await db.getAllFromIndex('summaries', 'projectId', projectId)
  return sums.sort((a, b) => a.chapterOrder - b.chapterOrder)
}
export async function getSummaryByChapter(chapterId: string) {
  const db = await getDB()
  return db.getFromIndex('summaries', 'chapterId', chapterId)
}
export async function saveSummary(s: ChapterSummary) {
  const db = await getDB()
  return db.put('summaries', s)
}
export async function deleteSummary(id: string) {
  const db = await getDB()
  return db.delete('summaries', id)
}

// ─── Key Events ────────────────────────────────────────
export async function getKeyEvents(projectId: string) {
  const db = await getDB()
  return db.getAllFromIndex('keyEvents', 'projectId', projectId)
}
export async function saveKeyEvent(e: KeyEvent) {
  const db = await getDB()
  return db.put('keyEvents', e)
}
export async function deleteKeyEvent(id: string) {
  const db = await getDB()
  return db.delete('keyEvents', id)
}

// ─── Outline ───────────────────────────────────────────
export async function getOutlineNodes(projectId: string) {
  const db = await getDB()
  return db.getAllFromIndex('outline', 'projectId', projectId)
}
export async function saveOutlineNode(node: OutlineNode) {
  const db = await getDB()
  return db.put('outline', node)
}
export async function deleteOutlineNode(id: string) {
  const db = await getDB()
  const children = await db.getAllFromIndex('outline', 'parentId', id)
  const tx = db.transaction('outline', 'readwrite')
  for (const child of children) await tx.store.delete(child.id)
  await tx.store.delete(id)
  await tx.done
}
export async function getOutlineChildren(parentId: string) {
  const db = await getDB()
  return db.getAllFromIndex('outline', 'parentId', parentId)
}

// ─── Global Settings ───────────────────────────────────
export async function getSettings() {
  const db = await getDB()
  return db.get('settings', 'global')
}
export async function saveSettings(settings: { id: string; [key: string]: unknown }) {
  const db = await getDB()
  return db.put('settings', settings)
}

// ─── Outline Migration (v4→v5) ──────────────────────────
export async function migrateOutlines() {
  const db = await getDB()
  if (!db.objectStoreNames.contains('outline')) return
  const tx = db.transaction('outline', 'readwrite')
  const store = tx.store
  const all: OutlineNode[] = await store.getAll()

  // First pass: convert types
  for (const node of all) {
    if ((node as any).type === 'volume' || ((node as any).isBranch && node.parentId === null)) {
      node.type = 'main'
      node.lineId = node.id
    } else {
      node.type = 'branch'
      node.lineId = ''
    }
    delete (node as any).isBranch
    await store.put(node)
  }

  // Second pass: fill lineId for branch nodes by walking parent chain
  const allUpdated: OutlineNode[] = await store.getAll()
  for (const node of allUpdated) {
    if (node.type === 'branch' && !node.lineId) {
      let current = allUpdated.find(n => n.id === (node.parentId as string))
      while (current) {
        if (current.type === 'main') {
          node.lineId = current.lineId
          break
        }
        current = current.parentId ? allUpdated.find(n => n.id === current!.parentId as string) : undefined
      }
      if (!node.lineId) node.lineId = node.projectId // fallback
      await store.put(node)
    }
  }

  await tx.done
  // Set flag so migration only runs once
  localStorage.setItem('outline_v5_migrated', '1')
}

// ─── Volume Plans ────────────────────────────────────────
export async function getVolumePlan(projectId: string) {
  const db = await getDB()
  return db.getFromIndex('volumePlans', 'projectId', projectId)
}
export async function saveVolumePlan(plan: any) {
  const db = await getDB()
  return db.put('volumePlans', plan)
}
export async function deleteVolumePlan(id: string) {
  const db = await getDB()
  return db.delete('volumePlans', id)
}

// ─── Daily Stats ─────────────────────────────────────────
export interface DailyStat {
  id: string
  projectId: string
  date: string
  totalWords: number
  wordsAdded: number
  chapterCount: number
  completedCount: number
}

export async function getDailyStats(projectId: string): Promise<DailyStat[]> {
  const db = await getDB()
  return db.getAllFromIndex('dailyStats', 'projectId', projectId)
}

export async function saveDailyStat(stat: DailyStat) {
  const db = await getDB()
  return db.put('dailyStats', stat)
}
