import { create } from 'zustand'
import type { Chapter } from '@/types'
import type { DailyStat } from '@/services/db'
import { getDailyStats, saveDailyStat } from '@/services/db'

interface StatsState {
  dailyStats: DailyStat[]
  loading: boolean
  loadStats: (projectId: string) => Promise<void>
  recordDailyWords: (projectId: string, totalWords: number, chapters: Chapter[]) => Promise<void>
}

export const useStatsStore = create<StatsState>((set, get) => ({
  dailyStats: [],
  loading: false,

  loadStats: async (projectId) => {
    set({ loading: true })
    const stats = await getDailyStats(projectId)
    set({ dailyStats: stats, loading: false })
  },

  recordDailyWords: async (projectId, totalWords, chapters) => {
    const today = new Date().toISOString().slice(0, 10)
    const existing = get().dailyStats.find(s => s.date === today)
    const prevTotal = existing?.totalWords ?? (
      get().dailyStats.length > 0
        ? get().dailyStats[get().dailyStats.length - 1].totalWords
        : 0
    )
    const wordsAdded = Math.max(0, totalWords - prevTotal)
    const completedCount = chapters.filter(c => c.status === 'completed').length

    const stat: DailyStat = {
      id: `${projectId}_${today}`,
      projectId,
      date: today,
      totalWords,
      wordsAdded: existing ? existing.wordsAdded + wordsAdded : wordsAdded,
      chapterCount: chapters.length,
      completedCount,
    }

    await saveDailyStat(stat)
    set((s) => ({
      dailyStats: existing
        ? s.dailyStats.map(d => d.date === today ? stat : d)
        : [...s.dailyStats, stat],
    }))
  },
}))
