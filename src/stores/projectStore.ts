import { create } from 'zustand'
import type { Project, Chapter } from '@/types'
import { getAllProjects, getChapters } from '@/services/db'

interface ProjectState {
  projects: Project[]
  currentProject: Project | null
  chapters: Chapter[]
  currentChapter: Chapter | null
  loading: boolean
  aiAppendText: string

  loadProjects: () => Promise<void>
  loadChapters: (projectId: string) => Promise<void>
  setCurrentProject: (project: Project | null) => void
  setCurrentChapter: (chapter: Chapter | null) => void
  addProject: (project: Project) => void
  removeProject: (id: string) => void
  addChapter: (chapter: Chapter) => void
  removeChapter: (id: string) => void
  updateChapterContent: (id: string, content: string) => void
  updateChapterTitle: (id: string, title: string) => void
  updateChapterStatus: (id: string, status: 'draft' | 'completed') => void
  appendToEditor: (text: string) => void
}

export const useProjectStore = create<ProjectState>((set) => ({
  projects: [],
  currentProject: null,
  chapters: [],
  currentChapter: null,
  loading: false,
  aiAppendText: '',

  loadProjects: async () => {
    set({ loading: true })
    const projects = await getAllProjects()
    set({ projects, loading: false })
  },

  loadChapters: async (projectId: string) => {
    const chapters = await getChapters(projectId)
    set({ chapters })
  },

  setCurrentProject: (project) => set({ currentProject: project }),
  setCurrentChapter: (chapter) => set({ currentChapter: chapter }),

  addProject: (project) => set((s) => ({ projects: [...s.projects, project] })),
  removeProject: (id) =>
    set((s) => ({
      projects: s.projects.filter((p) => p.id !== id),
      currentProject: s.currentProject?.id === id ? null : s.currentProject,
    })),

  addChapter: (chapter) =>
    set((s) => ({ chapters: [...s.chapters, chapter] })),

  removeChapter: (id) =>
    set((s) => ({
      chapters: s.chapters.filter((c) => c.id !== id),
      currentChapter: s.currentChapter?.id === id ? null : s.currentChapter,
    })),

  updateChapterContent: (id, content) =>
    set((s) => ({
      chapters: s.chapters.map((c) =>
        c.id === id ? { ...c, content, updatedAt: Date.now() } : c
      ),
      currentChapter:
        s.currentChapter?.id === id
          ? { ...s.currentChapter, content, updatedAt: Date.now() }
          : s.currentChapter,
    })),

  updateChapterTitle: (id, title) =>
    set((s) => ({
      chapters: s.chapters.map((c) =>
        c.id === id ? { ...c, title, updatedAt: Date.now() } : c
      ),
      currentChapter:
        s.currentChapter?.id === id
          ? { ...s.currentChapter, title, updatedAt: Date.now() }
          : s.currentChapter,
    })),

  updateChapterStatus: (id, status) =>
    set((s) => ({
      chapters: s.chapters.map((c) => c.id === id ? { ...c, status, updatedAt: Date.now() } : c),
      currentChapter:
        s.currentChapter?.id === id ? { ...s.currentChapter, status, updatedAt: Date.now() } : s.currentChapter,
    })),

  appendToEditor: (text: string) => set({ aiAppendText: text }),
}))
