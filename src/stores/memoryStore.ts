import { create } from 'zustand'
import type { WorldEntry, ChapterSummary, KeyEvent, MemoryContext } from '@/types'
import {
  getWorldview, saveWorldEntry, deleteWorldEntry,
  getSummaries, saveSummary, deleteSummary,
  getKeyEvents, saveKeyEvent, deleteKeyEvent,
} from '@/services/db'

interface MemoryState {
  worldview: WorldEntry[]
  summaries: ChapterSummary[]
  keyEvents: KeyEvent[]
  currentContext: MemoryContext | null
  loading: boolean

  loadWorldview: (projectId: string) => Promise<void>
  addWorldEntry: (entry: WorldEntry) => Promise<void>
  updateWorldEntry: (id: string, updates: Partial<WorldEntry>) => Promise<void>
  removeWorldEntry: (id: string) => Promise<void>

  loadSummaries: (projectId: string) => Promise<void>
  addSummary: (summary: ChapterSummary) => Promise<void>
  removeSummary: (id: string) => Promise<void>

  loadKeyEvents: (projectId: string) => Promise<void>
  addKeyEvent: (event: KeyEvent) => Promise<void>
  removeKeyEvent: (id: string) => Promise<void>

  setCurrentContext: (context: MemoryContext | null) => void
}

export const useMemoryStore = create<MemoryState>((set, get) => ({
  worldview: [],
  summaries: [],
  keyEvents: [],
  currentContext: null,
  loading: false,

  loadWorldview: async (projectId) => {
    const entries = await getWorldview(projectId)
    set({ worldview: entries })
  },

  addWorldEntry: async (entry) => {
    await saveWorldEntry(entry)
    set((s) => ({ worldview: [...s.worldview, entry] }))
  },

  updateWorldEntry: async (id, updates) => {
    const entry = get().worldview.find((e) => e.id === id)
    if (!entry) return
    const updated = { ...entry, ...updates, updatedAt: Date.now() }
    await saveWorldEntry(updated)
    set((s) => ({
      worldview: s.worldview.map((e) => (e.id === id ? updated : e)),
    }))
  },

  removeWorldEntry: async (id) => {
    await deleteWorldEntry(id)
    set((s) => ({ worldview: s.worldview.filter((e) => e.id !== id) }))
  },

  loadSummaries: async (projectId) => {
    const summaries = await getSummaries(projectId)
    set({ summaries })
  },

  addSummary: async (summary) => {
    await saveSummary(summary)
    set((s) => ({ summaries: [...s.summaries, summary] }))
  },

  removeSummary: async (id) => {
    await deleteSummary(id)
    set((s) => ({ summaries: s.summaries.filter((s2) => s2.id !== id) }))
  },

  loadKeyEvents: async (projectId) => {
    const events = await getKeyEvents(projectId)
    set({ keyEvents: events })
  },

  addKeyEvent: async (event) => {
    await saveKeyEvent(event)
    set((s) => ({ keyEvents: [...s.keyEvents, event] }))
  },

  removeKeyEvent: async (id) => {
    await deleteKeyEvent(id)
    set((s) => ({ keyEvents: s.keyEvents.filter((e) => e.id !== id) }))
  },

  setCurrentContext: (context) => set({ currentContext: context }),
}))
