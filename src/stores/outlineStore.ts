import { create } from 'zustand'
import type { OutlineNode, OutlineNodeType, VolumeChapterPlan } from '@/types'
import {
  getOutlineNodes, saveOutlineNode, deleteOutlineNode as dbDeleteOutlineNode,
  migrateOutlines, getVolumePlan, saveVolumePlan,
} from '@/services/db'

interface OutlineState {
  nodes: OutlineNode[]
  volumePlan: VolumeChapterPlan | null
  loading: boolean

  loadOutline: (projectId: string) => Promise<void>
  addNode: (parentId: string | null, type: OutlineNodeType, title?: string) => Promise<OutlineNode>
  updateNode: (id: string, updates: Partial<OutlineNode>) => Promise<void>
  removeNode: (id: string) => Promise<void>
  toggleExpand: (id: string) => void
  getChildren: (parentId: string | null) => OutlineNode[]
  getNodePath: (id: string) => OutlineNode[]
  linkChapter: (nodeId: string, chapterId: string | null) => Promise<void>
  loadVolumePlan: (projectId: string) => Promise<void>
  setVolumePlan: (plan: VolumeChapterPlan | null) => Promise<void>
}

const typeLabels: Record<OutlineNodeType, string> = {
  main: '主线',
  branch: '支线',
}

export const useOutlineStore = create<OutlineState>((set, get) => ({
  nodes: [],
  volumePlan: null,
  loading: false,

  loadOutline: async (projectId) => {
    set({ loading: true })
    // Run migration once if needed
    if (!localStorage.getItem('outline_v5_migrated')) {
      await migrateOutlines()
    }
    const nodes = await getOutlineNodes(projectId)
    set({ nodes, loading: false })
  },

  addNode: async (parentId, type, title) => {
    const state = get()
    const siblings = state.nodes.filter((n) => n.parentId === parentId)
    const node: OutlineNode = {
      id: crypto.randomUUID(),
      projectId: state.nodes[0]?.projectId || (parentId ? state.nodes.find(n => n.id === parentId)?.projectId : '') || '',
      parentId,
      type,
      lineId: type === 'main' ? crypto.randomUUID() : '', // Will be computed below
      title: title || `新${typeLabels[type]}${siblings.length + 1}`,
      summary: '',
      keywords: [],
      chapterId: null,
      foreshadowing: '',
      order: siblings.length,
      expanded: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    // Compute lineId for branch nodes
    if (type === 'branch' && parentId) {
      const allNodes = [...state.nodes, node]
      let current = allNodes.find(n => n.id === parentId)
      while (current) {
        if (current.type === 'main') {
          node.lineId = current.lineId
          break
        }
        current = current.parentId ? allNodes.find(n => n.id === current!.parentId) : undefined
      }
    }
    if (type === 'main') {
      node.lineId = node.id
    }
    await saveOutlineNode(node)
    set((s) => ({ nodes: [...s.nodes, node] }))
    return node
  },

  updateNode: async (id, updates) => {
    const state = get()
    const node = state.nodes.find((n) => n.id === id)
    if (!node) return
    const updated = { ...node, ...updates, updatedAt: Date.now() }
    await saveOutlineNode(updated)
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? updated : n)),
    }))
  },

  removeNode: async (id) => {
    await dbDeleteOutlineNode(id)
    set((s) => {
      const toRemove = new Set<string>()
      const collectDescendants = (nodeId: string) => {
        toRemove.add(nodeId)
        s.nodes.filter((n) => n.parentId === nodeId).forEach((n) => collectDescendants(n.id))
      }
      collectDescendants(id)
      return { nodes: s.nodes.filter((n) => !toRemove.has(n.id)) }
    })
  },

  toggleExpand: (id) => {
    set((s) => ({
      nodes: s.nodes.map((n) => (n.id === id ? { ...n, expanded: !n.expanded } : n)),
    }))
  },

  getChildren: (parentId) => {
    const state = get()
    return state.nodes
      .filter((n) => n.parentId === parentId)
      .sort((a, b) => a.order - b.order)
  },

  getNodePath: (id) => {
    const state = get()
    const path: OutlineNode[] = []
    let current = state.nodes.find((n) => n.id === id)
    while (current) {
      path.unshift(current)
      current = current.parentId ? state.nodes.find((n) => n.id === current!.parentId) : undefined
    }
    return path
  },

  linkChapter: async (nodeId, chapterId) => {
    await get().updateNode(nodeId, { chapterId })
  },

  loadVolumePlan: async (projectId) => {
    const plan = await getVolumePlan(projectId)
    set({ volumePlan: plan || null })
  },

  setVolumePlan: async (plan) => {
    if (plan) {
      await saveVolumePlan(plan)
    }
    set({ volumePlan: plan })
  },
}))
