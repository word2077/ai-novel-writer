import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { getProject } from '@/services/db'
import { saveWorldEntry } from '@/services/db'
import { saveOutlineNode } from '@/services/db'
import type { WorldEntry, OutlineNode } from '@/types'

// ─── Types ─────────────────────────────────────────────
type Category = { name: string; entries: { name: string; notes: string }[] }

// ─── Main ──────────────────────────────────────────────
export default function ProjectWizard() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { currentProject, setCurrentProject } = useProjectStore()
  const { apiKey } = useSettingsStore()
  const { loadWorldview } = useMemoryStore()
  const { loadOutline } = useOutlineStore()

  const [step, setStep] = useState<'worldview' | 'storyline'>('worldview')
  const [intro, setIntro] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [coreConflict, setCoreConflict] = useState('')
  const [generating, setGenerating] = useState(false)

  // New category form
  const [newCatName, setNewCatName] = useState('')
  const [showNewCat, setShowNewCat] = useState(false)

  // Load project
  useEffect(() => {
    if (!id) return
    getProject(id).then((p) => {
      if (!p) { navigate('/'); return }
      setCurrentProject(p)
    })
  }, [id, setCurrentProject, navigate])

  // ─── AI Worldview Generation ──────────────────────────
  const handleGenerateWorldview = async () => {
    if (!apiKey || !intro.trim()) return
    setGenerating(true)
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [{
            role: 'system',
            content: `你是一位专业的世界观设计师。根据用户的小说创意简介，生成世界观设定。返回JSON格式：
{
  "categories": [
    {
      "name": "分类名（如：世界背景、主要势力、种族、魔法体系、科技水平等）",
      "entries": [{ "name": "条目名", "notes": "详细描述" }]
    }
  ],
  "coreConflict": "核心冲突的一句话描述"
}
分类名要贴合作品题材，条目要具体有内容。只输出JSON，不要其他文字。`,
          }, {
            role: 'user',
            content: `小说创意：${intro}\n${currentProject?.stylePrompt ? `写作风格：${currentProject.stylePrompt}` : ''}`,
          }],
          temperature: 0.7,
          max_tokens: 2000,
          stream: false,
        }),
      })
      const data = await response.json()
      const raw = data.choices?.[0]?.message?.content?.trim() || ''
      const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim()
      try {
        const parsed = JSON.parse(cleaned)
        if (parsed.categories) setCategories(parsed.categories)
        if (parsed.coreConflict) setCoreConflict(parsed.coreConflict)
      } catch { /* ignore parse error */ }
    } catch (err) {
      console.error('生成世界观失败', err)
    } finally {
      setGenerating(false)
    }
  }

  // ─── Category CRUD ────────────────────────────────────
  const addCategory = () => {
    if (!newCatName.trim()) return
    setCategories([...categories, { name: newCatName.trim(), entries: [] }])
    setNewCatName('')
    setShowNewCat(false)
  }
  const removeCategory = (idx: number) => {
    setCategories(categories.filter((_, i) => i !== idx))
  }
  const addEntry = (catIdx: number, name: string, notes: string) => {
    const updated = [...categories]
    updated[catIdx] = { ...updated[catIdx], entries: [...updated[catIdx].entries, { name, notes }] }
    setCategories(updated)
  }
  const removeEntry = (catIdx: number, entryIdx: number) => {
    const updated = [...categories]
    updated[catIdx] = { ...updated[catIdx], entries: updated[catIdx].entries.filter((_, i) => i !== entryIdx) }
    setCategories(updated)
  }

  // ─── Save & Continue ──────────────────────────────────
  const handleSaveWorldview = async () => {
    if (!id) return
    // Save all entries to DB
    for (const cat of categories) {
      for (const entry of cat.entries) {
        const worldEntry: WorldEntry = {
          id: crypto.randomUUID(),
          projectId: id,
          type: cat.name,
          name: entry.name,
          attributes: {},
          notes: entry.notes,
          tags: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        await saveWorldEntry(worldEntry)
      }
    }
    await loadWorldview(id)
    setStep('storyline')
  }

  const handleSkip = () => setStep('storyline')

  // ─── Storyline Step ───────────────────────────────────
  if (step === 'storyline') {
    return (
      <StorylineBuilder
        projectId={id!}
        worldviewIntro={intro}
        coreConflict={coreConflict}
        projectStyle={currentProject?.stylePrompt || ''}
        onDone={async () => {
          await loadOutline(id!)
          navigate(`/project/${id}`)
        }}
        onBack={() => setStep('worldview')}
      />
    )
  }

  // ─── Worldview Step ───────────────────────────────────
  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex">
      <div className="flex-1 max-w-4xl mx-auto p-8 overflow-y-auto">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">构建世界观</h1>
        <p className="text-[var(--text-tertiary)] mb-6">为《{currentProject?.name}》打造独特的世界</p>

        {/* Intro */}
        <div className="mb-6">
          <label className="text-sm text-[var(--text-secondary)] mb-2 block">一句话简介 / 核心创意</label>
          <textarea
            value={intro}
            onChange={(e) => setIntro(e.target.value)}
            placeholder="用一句话描述你的故事创意，AI 将据此生成世界观...
例如：人类星际帝国崩溃后，一支基因改造舰队在未知星域遭遇古老外星文明..."
            rows={3}
            className="w-full px-4 py-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]
                       placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none" />
          <button
            onClick={handleGenerateWorldview}
            disabled={!apiKey || !intro.trim() || generating}
            className="mt-2 px-4 py-2 bg-purple-600/30 text-purple-400 border border-purple-500/30 rounded-lg
                       hover:bg-purple-600/50 transition-colors disabled:opacity-40 text-sm">
            {generating ? '🤖 AI 生成中...' : '🤖 AI 根据简介生成世界观'}
          </button>
        </div>

        {/* Categories */}
        <div className="space-y-4 mb-6">
          {categories.map((cat, catIdx) => (
            <div key={catIdx} className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-medium text-[var(--text-primary)]">{cat.name}</h3>
                <button onClick={() => removeCategory(catIdx)}
                  className="text-[var(--text-muted)] hover:text-red-400 transition-colors text-sm">删除</button>
              </div>

              {/* Entries */}
              <div className="space-y-2">
                {cat.entries.map((entry, entryIdx) => (
                  <div key={entryIdx}
                    className="flex items-start gap-3 bg-[var(--bg-surface)]/50 rounded-lg p-3 group">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--text-secondary)]">{entry.name}</p>
                      {entry.notes && (
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">{entry.notes}</p>
                      )}
                    </div>
                    <button onClick={() => removeEntry(catIdx, entryIdx)}
                      className="text-[var(--text-muted)] hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6L6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>

              {/* Add entry inline */}
              <AddEntryForm onAdd={(name, notes) => addEntry(catIdx, name, notes)} />
            </div>
          ))}
        </div>

        {/* Add category */}
        {showNewCat ? (
          <div className="flex items-center gap-2 mb-4">
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') addCategory(); if (e.key === 'Escape') setShowNewCat(false) }}
              placeholder="分类名（如：势力、种族、魔法体系...）"
              className="flex-1 px-3 py-2 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)] text-sm
                         placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
              autoFocus />
            <button onClick={addCategory}
              className="px-3 py-2 bg-[var(--accent)] text-[var(--text-primary)] text-sm rounded-lg hover:bg-[var(--accent-dark)]">确认</button>
            <button onClick={() => setShowNewCat(false)}
              className="px-3 py-2 bg-[var(--bg-surface)] text-[var(--text-tertiary)] text-sm rounded-lg hover:bg-[var(--bg-surface)]/80">取消</button>
          </div>
        ) : (
          <button onClick={() => setShowNewCat(true)}
            className="w-full py-2.5 border-2 border-dashed border-[var(--border-subtle)] rounded-lg text-[var(--text-muted)]
                       hover:border-[var(--border-default)] hover:text-[var(--text-tertiary)] transition-colors text-sm mb-6">
            + 添加分类
          </button>
        )}

        {/* Core conflict */}
        <div className="mb-6">
          <label className="text-sm text-[var(--text-secondary)] mb-2 block">核心冲突 / 主线方向</label>
          <textarea
            value={coreConflict}
            onChange={(e) => setCoreConflict(e.target.value)}
            placeholder="描述故事的核心冲突或主线..."
            rows={2}
            className="w-full px-4 py-3 bg-[var(--bg-panel)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]
                       placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none" />
        </div>

        {/* Actions */}
        <div className="flex gap-3 justify-end pb-8">
          <button onClick={handleSkip}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]">
            跳过
          </button>
          <button onClick={handleSaveWorldview}
            className="px-6 py-2 rounded-lg bg-[var(--accent)] text-[var(--text-primary)] hover:bg-[var(--accent-dark)] font-medium">
            下一步：规划故事线
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Sub-component: AddEntryForm ────────────────────────
function AddEntryForm({ onAdd }: { onAdd: (name: string, notes: string) => void }) {
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [open, setOpen] = useState(false)

  if (!open) {
    return (
      <button onClick={() => setOpen(true)}
        className="mt-2 text-xs text-[var(--text-muted)] hover:text-[var(--text-tertiary)] transition-colors">
        + 添加条目
      </button>
    )
  }

  return (
    <div className="mt-2 space-y-2 bg-[var(--bg-surface)]/30 rounded-lg p-3">
      <input value={name} onChange={(e) => setName(e.target.value)}
        placeholder="条目名" autoFocus
        className="w-full px-2 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded text-[var(--text-primary)]
                   placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]" />
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
        placeholder="描述（可选）" rows={2}
        className="w-full px-2 py-1.5 text-sm bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded text-[var(--text-primary)]
                   placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none" />
      <div className="flex gap-2">
        <button onClick={() => { if (name.trim()) { onAdd(name.trim(), notes.trim()); setName(''); setNotes(''); setOpen(false) } }}
          className="px-3 py-1 text-xs bg-[var(--accent)] text-[var(--text-primary)] rounded hover:bg-[var(--accent-dark)]">添加</button>
        <button onClick={() => setOpen(false)}
          className="px-3 py-1 text-xs bg-[var(--bg-surface)] text-[var(--text-tertiary)] rounded hover:bg-[var(--bg-surface)]/80">取消</button>
      </div>
    </div>
  )
}

// ─── StorylineBuilder ───────────────────────────────────
function StorylineBuilder({ projectId, worldviewIntro, coreConflict, projectStyle, onDone, onBack }: {
  projectId: string
  worldviewIntro: string
  coreConflict: string
  projectStyle: string
  onDone: () => void
  onBack: () => void
}) {
  const { apiKey } = useSettingsStore()
  const [nodes, setNodes] = useState<OutlineNode[]>([])
  const [generating, setGenerating] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')

  const rootNodes = nodes.filter((n) => n.parentId === null).sort((a, b) => a.order - b.order)
  const getChildren = (parentId: string) =>
    nodes.filter((n) => n.parentId === parentId).sort((a, b) => a.order - b.order)

  // Helper: find the main line ancestor's id for a given node
  const findMainLine = (parentId: string | null, allNodes: OutlineNode[]): string => {
    if (!parentId) return ''
    const parent = allNodes.find(n => n.id === parentId)
    if (!parent) return ''
    if (parent.type === 'main') return parent.lineId
    return findMainLine(parent.parentId, allNodes)
  }

  const addMainLine = () => {
    const existingMains = nodes.filter(n => n.type === 'main').length
    const newNode: OutlineNode = {
      id: crypto.randomUUID(),
      projectId,
      parentId: null,
      type: 'main',
      lineId: crypto.randomUUID(),
      title: `主线${existingMains + 1}`,
      summary: '',
      keywords: [],
      chapterId: null,
      foreshadowing: '',
      order: rootNodes.length,
      expanded: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    newNode.lineId = newNode.id
    setNodes(prev => [...prev, newNode])
  }

  const addBranch = (parentId: string) => {
    const siblings = nodes.filter(n => n.parentId === parentId)
    const allNodes = [...nodes]
    const newNode: OutlineNode = {
      id: crypto.randomUUID(),
      projectId,
      parentId,
      type: 'branch',
      lineId: findMainLine(parentId, allNodes),
      title: `新节点${siblings.length + 1}`,
      summary: '',
      keywords: [],
      chapterId: null,
      foreshadowing: '',
      order: siblings.length,
      expanded: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    setNodes(prev => [...prev, newNode])
  }

  const handleAiRecommend = async () => {
    if (!apiKey) return
    setGenerating(true)
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [{
            role: 'system',
            content: `你是一位专业的小说结构规划师。根据用户的世界观和核心冲突，推荐故事骨架结构。
返回JSON格式：
{
  "mainLines": [
    {
      "title": "主线名称（如：主角成长线）",
      "summary": "这条主线的概要",
      "branches": [
        { "title": "支线节点", "summary": "该节点的情节要点" }
      ]
    }
  ]
}
主线是故事的主要脉络（可有多条，代表双/多主线叙事），支线是附着在主线节点上的分支情节。
不要包含卷/章的概念——那会在后续单独处理。
只输出JSON，不要有其他文字。`,
          }, {
            role: 'user',
            content: `世界观：${worldviewIntro}\n核心冲突：${coreConflict}\n写作风格：${projectStyle}\n请推荐故事骨架结构（支持双主线）。`,
          }],
          temperature: 0.6,
          max_tokens: 3000,
          stream: false,
        }),
      })
      const data = await response.json()
      const raw = data.choices?.[0]?.message?.content?.trim() || ''
      const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim()
      try {
        const parsed = JSON.parse(cleaned)
        const newNodes: OutlineNode[] = []
        let mainOrder = rootNodes.length
        parsed.mainLines?.forEach((ml: { title: string; summary: string; branches: { title: string; summary: string }[] }) => {
          const mainNode: OutlineNode = {
            id: crypto.randomUUID(), projectId, parentId: null, type: 'main',
            lineId: '', title: ml.title, summary: ml.summary, keywords: [],
            chapterId: null, foreshadowing: '', order: mainOrder++, expanded: true,
            createdAt: Date.now(), updatedAt: Date.now(),
          }
          mainNode.lineId = mainNode.id
          newNodes.push(mainNode)
          ml.branches?.forEach((br, brIdx) => {
            newNodes.push({
              id: crypto.randomUUID(), projectId, parentId: mainNode.id,
              type: 'branch', lineId: mainNode.lineId,
              title: br.title, summary: br.summary, keywords: [],
              chapterId: null, foreshadowing: '',
              order: brIdx, expanded: true, createdAt: Date.now(), updatedAt: Date.now(),
            })
          })
        })
        setNodes(prev => [...prev, ...newNodes])
      } catch { /* ignore */ }
    } catch (err) { console.error('AI推荐失败', err) }
    finally { setGenerating(false) }
  }

  const handleSaveOutline = async () => {
    for (const node of nodes) {
      await saveOutlineNode(node)
    }
    onDone()
  }

  const renderNode = (node: OutlineNode, depth: number) => {
    const children = getChildren(node.id)
    const isMain = node.type === 'main'
    const icon = isMain ? '⏺' : '└'
    const titleColor = isMain ? 'text-blue-400' : 'text-[var(--text-secondary)]'

    return (
      <div key={node.id}>
        <div className="flex items-center gap-2 py-1.5 group"
          style={{ paddingLeft: depth * 20 }}>
          <span className="text-xs">{icon}</span>
          {editingId === node.id ? (
            <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)}
              onBlur={() => {
                setNodes(prev => prev.map(n => n.id === node.id ? { ...n, title: editTitle, updatedAt: Date.now() } : n))
                setEditingId(null)
              }}
              onKeyDown={(e) => { if (e.key === 'Enter') {
                setNodes(prev => prev.map(n => n.id === node.id ? { ...n, title: editTitle, updatedAt: Date.now() } : n))
                setEditingId(null)
              }}}
              className="text-sm bg-[var(--bg-surface)] text-[var(--text-primary)] px-1.5 py-0.5 rounded border border-[var(--border-subtle)]
                         focus:outline-none focus:border-[var(--accent)] flex-1" autoFocus />
          ) : (
            <span className={`text-sm flex-1 font-medium ${titleColor}`}>
              {node.title}
            </span>
          )}
          <div className="flex gap-0.5 opacity-0 group-hover:opacity-100">
            <button onClick={() => { setEditingId(node.id); setEditTitle(node.title) }}
              className="text-[var(--text-muted)] hover:text-[var(--text-secondary)] text-xs" title="编辑">✎</button>
            {isMain && (
              <button onClick={() => addBranch(node.id)}
                className="text-[var(--text-muted)] hover:text-blue-400 text-xs" title="添加子节点">+</button>
            )}
            <button onClick={() => setNodes(prev => prev.filter(n => n.id !== node.id))}
              className="text-[var(--text-muted)] hover:text-red-400 text-xs" title="删除">✕</button>
          </div>
        </div>
        {node.summary && (
          <p className="text-xs text-[var(--text-muted)] ml-6" style={{ paddingLeft: depth * 20 }}>
            {node.summary}
          </p>
        )}
        {children.map((ch) => renderNode(ch, depth + 1))}
      </div>
    )
  }

  // Group main lines for dual main line display
  const mainLineNodes = rootNodes.filter(n => n.type === 'main')

  return (
    <div className="min-h-screen bg-[var(--bg-app)] flex">
      <div className="flex-1 max-w-4xl mx-auto p-8 overflow-y-auto">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2">规划故事线</h1>
        <p className="text-[var(--text-tertiary)] mb-6">搭建故事骨架：主线是故事的主要脉络，支持双主线叙事</p>

        <div className="flex gap-3 mb-6">
          <button onClick={handleAiRecommend}
            disabled={!apiKey || generating}
            className="px-4 py-2 bg-purple-600/30 text-purple-400 border border-purple-500/30 rounded-lg
                       hover:bg-purple-600/50 transition-colors disabled:opacity-40 text-sm">
            {generating ? '🤖 生成中...' : '🤖 AI 推荐故事结构'}
          </button>
          <button onClick={addMainLine}
            className="px-4 py-2 bg-blue-600/20 text-blue-400 rounded-lg hover:bg-blue-600/40 text-sm">
            + 添加主线
          </button>
        </div>

        {/* Legend */}
        <div className="flex gap-4 text-xs text-[var(--text-muted)] mb-4">
          <span>⏺ 主线</span><span>└ 支线</span>
        </div>

        {/* Tree — dual main line display */}
        {mainLineNodes.length === 0 ? (
          <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-4 mb-8 min-h-[200px] flex items-center justify-center">
            <p className="text-[var(--text-muted)] text-center py-12 text-sm">
              点击「+ 添加主线」搭建你的故事骨架，或使用 AI 推荐
            </p>
          </div>
        ) : mainLineNodes.length === 1 ? (
          <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-4 mb-8 min-h-[200px]">
            {rootNodes.map((n) => renderNode(n, 0))}
          </div>
        ) : (
          <div className="flex flex-col gap-4 mb-8">
            {mainLineNodes.map((mainNode, idx) => (
              <div key={mainNode.id} className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-4">
                <div className="text-xs text-[var(--text-muted)] mb-2">主线 #{idx + 1}</div>
                {renderNode(mainNode, 0)}
                {getChildren(mainNode.id).map(ch => renderNode(ch, 1))}
              </div>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3 justify-end pb-8">
          <button onClick={onBack}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]">上一步</button>
          <button onClick={handleSaveOutline}
            className="px-6 py-2 rounded-lg bg-[var(--accent)] text-[var(--text-primary)] hover:bg-[var(--accent-dark)] font-medium">
            完成设置，开始写作
          </button>
        </div>
      </div>
    </div>
  )
}
