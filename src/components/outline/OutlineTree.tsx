import { useState } from 'react'
import { useOutlineStore } from '@/stores/outlineStore'
import { useProjectStore } from '@/stores/projectStore'
import { saveChapter } from '@/services/db'
import type { OutlineNode, OutlineNodeType } from '@/types'
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates,
  useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'

const typeIcons: Record<OutlineNodeType, string> = {
  main: '⏺',
  branch: '└',
}

const typeColors: Record<OutlineNodeType, string> = {
  main: 'text-blue-400',
  branch: 'text-[var(--text-tertiary)]',
}

function SortableItem({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  }
  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <div className="flex items-center gap-0.5">
        <span
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-[var(--text-muted)] hover:text-[var(--text-secondary)] text-[10px] flex-shrink-0 select-none"
          title="拖拽排序"
        >
          ⠿
        </span>
        {children}
      </div>
    </div>
  )
}

export default function OutlineTree() {
  const { nodes, addNode, updateNode, removeNode, toggleExpand, getChildren } = useOutlineStore()
  const { chapters, setCurrentChapter, addChapter } = useProjectStore()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editSummary, setEditSummary] = useState('')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [showAddMenu, setShowAddMenu] = useState<{ parentId: string | null; x: number; y: number } | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const hasChildren = (nodeId: string) => {
    return nodes.some((n) => n.parentId === nodeId)
  }

  const getIndent = (node: OutlineNode): number => {
    let depth = 0
    let current = node
    while (current.parentId) {
      depth++
      current = nodes.find((n) => n.id === current.parentId)!
    }
    return depth
  }

  const handleStartEdit = (node: OutlineNode) => {
    setEditingId(node.id)
    setEditTitle(node.title)
    setEditSummary(node.summary)
  }

  const handleSaveEdit = async (nodeId: string) => {
    await updateNode(nodeId, { title: editTitle.trim(), summary: editSummary.trim() })
    setEditingId(null)
    setEditTitle('')
    setEditSummary('')
  }

  const handleAddChild = async (parentId: string | null, type: OutlineNodeType) => {
    await addNode(parentId, type)
    setShowAddMenu(null)
    if (parentId) {
      const parent = nodes.find((n) => n.id === parentId)
      if (parent && !parent.expanded) {
        toggleExpand(parentId)
      }
    }
  }

  const handleCreateChapter = async (node: OutlineNode) => {
    const projectId = nodes[0]?.projectId
    if (!projectId) return
    const now = Date.now()
    const chapter = {
      id: crypto.randomUUID(),
      projectId,
      title: node.title,
      order: chapters.length,
      content: '',
      status: 'draft' as const,
      createdAt: now,
      updatedAt: now,
    }
    await updateNode(node.id, { chapterId: chapter.id })
    await saveChapter(chapter)
    addChapter(chapter)
    setCurrentChapter(chapter)
  }

  const handleContextMenu = (e: React.MouseEvent, nodeId: string | null) => {
    e.preventDefault()
    setShowAddMenu({ parentId: nodeId, x: e.clientX, y: e.clientY })
  }

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const draggedNode = nodes.find(n => n.id === active.id)
    const overNode = nodes.find(n => n.id === over.id)
    if (!draggedNode || !overNode) return

    // Only allow sibling reorder (same parentId)
    if (draggedNode.parentId !== overNode.parentId) return

    const siblings = nodes
      .filter(n => n.parentId === draggedNode.parentId)
      .sort((a, b) => a.order - b.order)

    const oldIndex = siblings.findIndex(n => n.id === active.id)
    const newIndex = siblings.findIndex(n => n.id === over.id)
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return

    const reordered = arrayMove(siblings, oldIndex, newIndex)
    for (let i = 0; i < reordered.length; i++) {
      if (reordered[i].order !== i) {
        await updateNode(reordered[i].id, { order: i })
      }
    }
  }

  const addMenuTypes: OutlineNodeType[] = ['main', 'branch']

  const renderNode = (node: OutlineNode) => {
    const children = getChildren(node.id)
    const indent = getIndent(node)
    const isExpanded = node.expanded !== false
    const isSelected = selectedNodeId === node.id

    const nodeContent = (
      <div
        className={`flex-1 flex items-center gap-1.5 px-2 py-1.5 cursor-pointer text-sm transition-colors min-w-0
          ${isSelected ? 'bg-[var(--accent)]/10 border-l-2 border-l-[var(--accent)]' : 'border-l-2 border-l-transparent hover:bg-[var(--bg-surface)]/50'}
        `}
        style={{ paddingLeft: `${8 + indent * 16}px` }}
        onClick={() => { setSelectedNodeId(node.id) }}
        onContextMenu={(e) => handleContextMenu(e, node.id)}
      >
        {/* Expand/Collapse */}
        <button
          onClick={(e) => { e.stopPropagation(); toggleExpand(node.id) }}
          className={`flex-shrink-0 w-4 text-center text-[10px] transition-transform
            ${hasChildren(node.id) ? 'visible' : 'invisible'}
            ${isExpanded ? '' : '-rotate-90'}
          `}
        >
          ▼
        </button>

        <span className="text-xs flex-shrink-0">{typeIcons[node.type]}</span>

        {editingId === node.id ? (
          <input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onBlur={() => handleSaveEdit(node.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveEdit(node.id)
              if (e.key === 'Escape') setEditingId(null)
            }}
            className="flex-1 min-w-0 bg-[var(--bg-surface)] text-[var(--text-primary)] text-sm px-1.5 py-0.5 rounded
                       focus:outline-none focus:ring-1 focus:ring-[var(--accent)]"
            autoFocus
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span className={`flex-1 min-w-0 truncate ${typeColors[node.type]}`}>
            {node.title}
          </span>
        )}

        <div className="flex-shrink-0 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          {!node.chapterId && (
            <button
              onClick={(e) => { e.stopPropagation(); handleCreateChapter(node) }}
              className="p-0.5 text-[var(--text-muted)] hover:text-blue-400 transition-colors"
              title="创建写作章节"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); handleStartEdit(node) }}
            className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
            title="编辑"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); removeNode(node.id) }}
            className="p-0.5 text-[var(--text-muted)] hover:text-red-500 transition-colors"
            title="删除"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
          </button>
        </div>
      </div>
    )

    return (
      <div key={node.id}>
        <div className="group">
          <SortableItem id={node.id}>
            {nodeContent}
          </SortableItem>
        </div>

        {editingId === node.id && (
          <div className="px-4 pb-2" style={{ paddingLeft: `${24 + indent * 16}px` }}>
            <textarea
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              placeholder="摘要/关键事件/伏笔..."
              rows={2}
              className="w-full text-xs bg-[var(--bg-surface)] text-[var(--text-tertiary)] border border-[var(--border-subtle)] rounded px-2 py-1
                         focus:outline-none focus:border-[var(--accent)] resize-none"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}

        {node.chapterId && (
          <div className="px-4 pb-1" style={{ paddingLeft: `${24 + indent * 16}px` }}>
            <span className="text-[10px] text-green-600 bg-green-900/20 px-1.5 py-0.5 rounded">
              已关联写作章节
            </span>
          </div>
        )}

        {isExpanded && children.length > 0 && (
          <SortableContext items={children.map(c => c.id)} strategy={verticalListSortingStrategy}>
            {children.map(renderNode)}
          </SortableContext>
        )}
      </div>
    )
  }

  const rootNodes = getChildren(null)

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-[var(--border-default)] flex items-center justify-between">
        <span className="text-xs text-[var(--text-muted)]">大纲 ({nodes.length} 节点)</span>
        <div className="flex gap-1">
          <button
            onClick={() => handleAddChild(null, 'main')}
            className="text-xs px-2 py-1 rounded bg-[var(--accent)]/20 text-[var(--accent)]
                       hover:bg-[var(--accent)]/40 transition-colors"
          >
            + 主线
          </button>
        </div>
      </div>

      <div
        className="flex-1 overflow-y-auto py-1"
        onContextMenu={(e) => handleContextMenu(e, null)}
      >
        {rootNodes.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)] text-center py-8 px-4">
            右键点击空白处添加主线，开始规划你的故事结构
          </p>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={rootNodes.map(r => r.id)} strategy={verticalListSortingStrategy}>
              {rootNodes.map(renderNode)}
            </SortableContext>
          </DndContext>
        )}
      </div>

      {/* Add menu popup */}
      {showAddMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowAddMenu(null)}
            onContextMenu={(e) => { e.preventDefault(); setShowAddMenu(null) }}
          />
          <div
            className="fixed z-50 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg shadow-xl py-1 min-w-[120px]"
            style={{ left: showAddMenu.x, top: showAddMenu.y }}
          >
            {addMenuTypes.map((type) => (
              <button
                key={type}
                onClick={() => handleAddChild(showAddMenu.parentId, type)}
                className="w-full text-left px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]
                           transition-colors flex items-center gap-2"
              >
                <span>{typeIcons[type]}</span>
                <span className={typeColors[type]}>
                  添加{type === 'main' ? '主线' : '支线'}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
