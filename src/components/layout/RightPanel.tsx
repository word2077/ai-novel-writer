import { useState } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { useOutlineStore } from '@/stores/outlineStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useToast } from '@/components/shared/Toast'
import { generateVolumeChapterPlan } from '@/services/deepseek'
import { saveChapter, saveVolumePlan, saveOutlineNode } from '@/services/db'
import type { OutlineNode, VolumeChapterPlan } from '@/types'
import AIPanelV2 from '@/components/ai/AIPanelV2'
import MemoryPanel from '@/components/memory/MemoryPanel'
import StatsPanel from '@/components/stats/StatsPanel'
import ExportDialog from '@/components/shared/ExportDialog'

interface RightPanelProps {
  width?: number
  getEditorSelection?: () => { text: string; from: number; to: number } | null
  replaceEditorSelection?: (from: number, to: number, text: string) => void
}

export default function RightPanel({ width = 320, getEditorSelection, replaceEditorSelection }: RightPanelProps) {
  const [tab, setTab] = useState<'toc' | 'ai' | 'memory' | 'stats'>('toc')
  const { chapters, currentChapter, setCurrentChapter, addChapter } = useProjectStore()
  const { nodes: outlineNodes, volumePlan, setVolumePlan, loadOutline } = useOutlineStore()
  const { apiKey, model } = useSettingsStore()
  const { worldview } = useMemoryStore()
  const { toast } = useToast()
  const [generatingPlan, setGeneratingPlan] = useState(false)
  const [editingPlan, setEditingPlan] = useState<VolumeChapterPlan | null>(null)
  const [showExport, setShowExport] = useState(false)

  const rootNodes = outlineNodes.filter((n) => n.parentId === null).sort((a, b) => a.order - b.order)
  const getChildren = (parentId: string) =>
    outlineNodes.filter((n) => n.parentId === parentId).sort((a, b) => a.order - b.order)

  // ─── AI Auto-generate Volume/Chapter Plan ─────────────────
  const handleAutoAssign = async () => {
    if (!apiKey || !outlineNodes.length) return
    setGeneratingPlan(true)
    try {
      // Build storyline text from outline
      const storylineText = buildOutlineTextFn(outlineNodes)
      const worldviewText = worldview.map(e => `[${e.type}] ${e.name}: ${e.notes}`).join('\n')

      const result = await generateVolumeChapterPlan({
        apiKey,
        model,
        storyline: storylineText,
        worldview: worldviewText,
        stylePrompt: '',
      })

      const plan: VolumeChapterPlan = {
        id: crypto.randomUUID(),
        projectId: outlineNodes[0]?.projectId || '',
        volumes: result.volumes.map((vol, vi) => ({
          id: crypto.randomUUID(),
          title: vol.title,
          summary: vol.summary,
          order: vi,
          chapters: vol.chapters.map((ch, ci) => ({
            id: crypto.randomUUID(),
            title: ch.title,
            summary: ch.summary,
            estimatedWords: ch.estimatedWords,
            order: ci,
          })),
        })),
        aiGenerated: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }

      await saveVolumePlan(plan)
      setVolumePlan(plan)
      setEditingPlan(plan)
      toast('success', 'AI分卷方案已生成，请审核')
    } catch (err) {
      toast('error', `分卷生成失败: ${err instanceof Error ? err.message : '未知错误'}`)
    } finally {
      setGeneratingPlan(false)
    }
  }

  // ─── Apply Plan (create Chapter records + outline nodes) ──
  const handleApplyPlan = async () => {
    const plan = editingPlan || volumePlan
    if (!plan) return

    let createdCount = 0
    let firstChapter: any = null

    for (const vol of plan.volumes) {
      // Create volume-level outline node (main type)
      let volNode = outlineNodes.find(n => n.title === vol.title && n.type === 'main' && n.parentId === null)
      if (!volNode) {
        volNode = {
          id: crypto.randomUUID(),
          projectId: plan.projectId,
          parentId: null,
          type: 'main' as any,
          lineId: '',
          title: vol.title,
          summary: vol.summary,
          keywords: [],
          chapterId: null,
          foreshadowing: '',
          order: outlineNodes.filter(n => n.parentId === null).length,
          expanded: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        }
        volNode.lineId = volNode.id
        await saveOutlineNode(volNode as any)
      }

      for (const ch of vol.chapters) {
        const existingChapter = chapters.find(c => c.title === ch.title)
        if (!existingChapter) {
          const chapter = {
            id: ch.id,
            projectId: plan.projectId,
            title: ch.title,
            order: chapters.length + createdCount,
            content: '',
            status: 'draft' as const,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          }
          await saveChapter(chapter as any)
          addChapter(chapter as any)

          // Create outline node linked to this chapter
          await saveOutlineNode({
            id: crypto.randomUUID(),
            projectId: plan.projectId,
            parentId: volNode!.id,
            type: 'branch' as any,
            lineId: volNode!.lineId,
            title: ch.title,
            summary: ch.summary,
            keywords: [],
            chapterId: ch.id,
            foreshadowing: '',
            order: outlineNodes.filter(n => n.parentId === volNode!.id).length + createdCount,
            expanded: true,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          } as any)

          if (!firstChapter) firstChapter = chapter
          createdCount++
        }
      }
    }

    // Persist plan and reload outline
    saveVolumePlan({ ...plan, aiGenerated: true, createdAt: plan.createdAt || Date.now(), updatedAt: Date.now() })
    await setVolumePlan({ ...plan, aiGenerated: true, createdAt: plan.createdAt || Date.now(), updatedAt: Date.now() })

    // Reload outline to get the new nodes
    await loadOutline(plan.projectId)
    setEditingPlan(null)

    // Auto-select first chapter
    if (firstChapter) {
      setCurrentChapter(firstChapter)
      toast('success', `已创建 ${createdCount} 个章节，已打开第一章`)
    } else {
      toast('success', `已创建 ${createdCount} 个章节`)
    }
  }

  // ─── Plan Editing Helpers ─────────────────────────────────
  const updateVolTitle = (volId: string, title: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.map(v => v.id === volId ? { ...v, title } : v),
      updatedAt: Date.now(),
    })
  }

  const updateChTitle = (chId: string, title: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.map(v => ({
        ...v,
        chapters: v.chapters.map(c => c.id === chId ? { ...c, title } : c),
      })),
      updatedAt: Date.now(),
    })
  }

  const updateChWords = (chId: string, words: number) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.map(v => ({
        ...v,
        chapters: v.chapters.map(c => c.id === chId ? { ...c, estimatedWords: words } : c),
      })),
      updatedAt: Date.now(),
    })
  }

  const removeVolume = (volId: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.filter(v => v.id !== volId),
      updatedAt: Date.now(),
    })
  }

  const removeChapter = (chId: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.map(v => ({
        ...v,
        chapters: v.chapters.filter(c => c.id !== chId),
      })),
      updatedAt: Date.now(),
    })
  }

  const addVolume = () => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: [...editingPlan.volumes, {
        id: crypto.randomUUID(),
        title: `新增卷`,
        summary: '',
        order: editingPlan.volumes.length,
        chapters: [],
      }],
      updatedAt: Date.now(),
    })
  }

  const addChapterToVol = (volId: string) => {
    if (!editingPlan) return
    setEditingPlan({
      ...editingPlan,
      volumes: editingPlan.volumes.map(v => {
        if (v.id !== volId) return v
        return {
          ...v,
          chapters: [...v.chapters, {
            id: crypto.randomUUID(),
            title: `新章`,
            summary: '',
            estimatedWords: 3000,
            order: v.chapters.length,
          }],
        }
      }),
      updatedAt: Date.now(),
    })
  }

  const renderTocNode = (node: OutlineNode, depth: number): React.ReactNode => {
    const children = getChildren(node.id)
    const linkedChapter = chapters.find(c => c.id === node.chapterId)
    const isCurrent = currentChapter?.id === node.chapterId
    const isCompleted = linkedChapter?.status === 'completed'
    const icon = node.type === 'main' ? '⏺' : '└'

    return (
      <div key={node.id}>
        <div
          className={`flex items-center gap-1 py-1 px-2 cursor-pointer text-xs transition-colors
            ${isCurrent ? 'bg-[var(--accent)]/10 text-[var(--accent)]' : 'text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-surface)]/30'}
          `}
          style={{ paddingLeft: 8 + depth * 14 }}
          onClick={() => {
            if (node.chapterId && linkedChapter) {
              setCurrentChapter(linkedChapter)
            }
          }}
        >
          <span className="flex-shrink-0 w-3 text-center">
            {isCompleted ? (
              <span className="text-green-500 text-[10px]">✓</span>
            ) : isCurrent ? (
              <span className="text-[var(--accent)] text-[10px]">●</span>
            ) : (
              <span className="text-[8px]">{icon}</span>
            )}
          </span>
          <span className="flex-1 truncate">{node.title}</span>
        </div>
        {children.map((ch) => renderTocNode(ch, depth + 1))}
      </div>
    )
  }

  const hasPlan = editingPlan || volumePlan
  const displayPlan = editingPlan || volumePlan

  return (
    <aside className="bg-[var(--bg-panel)] border-l border-[var(--border-default)] flex flex-col flex-shrink-0" style={{ width }}>
      {/* Tabs */}
      <div className="flex border-b border-[var(--border-default)]">
        {(['toc', 'ai', 'memory', 'stats'] as const).map((t) => (
          <button key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
              tab === t ? 'text-[var(--accent)] border-b-2 border-[var(--accent)] bg-[var(--bg-surface)]/30' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
            }`}>
            {t === 'toc' ? '目录' : t === 'ai' ? 'AI创作' : t === 'memory' ? '记忆' : '统计'}
          </button>
        ))}
      </div>

      {/* TOC */}
      {tab === 'toc' && (
        <div className="flex-1 overflow-y-auto">
          {/* Export + AI Auto-Assign Buttons */}
          <div className="p-2 border-b border-[var(--border-subtle)] space-y-1">
            <button
              onClick={() => setShowExport(true)}
              className="w-full py-1.5 text-xs rounded bg-[var(--accent)]/20 text-[var(--accent)]
                         hover:bg-[var(--accent)]/40 transition-colors"
            >
              📥 导出
            </button>
            <button
              onClick={handleAutoAssign}
              disabled={!apiKey || generatingPlan || outlineNodes.length === 0}
              className="w-full py-1.5 text-xs rounded bg-[var(--accent)]/20 text-[var(--accent)]
                         hover:bg-[var(--accent)]/40 transition-colors disabled:opacity-40"
            >
              {generatingPlan ? '🤖 生成中...' : '🤖 AI 自动分卷'}
            </button>
            {hasPlan && (
              <div className="flex gap-1">
                <button
                  onClick={() => setEditingPlan(volumePlan)}
                  className={`flex-1 py-1 text-[10px] rounded transition-colors ${
                    editingPlan
                      ? 'bg-[var(--accent)]/30 text-[var(--accent)]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-tertiary)]'
                  }`}
                >
                  {editingPlan ? '编辑中' : '查看/编辑方案'}
                </button>
                <button
                  onClick={handleApplyPlan}
                  className="flex-1 py-1 text-[10px] rounded bg-green-600/20 text-green-400
                             hover:bg-green-600/40 transition-colors"
                >
                  ✅ 确认应用
                </button>
              </div>
            )}
          </div>

          {/* Plan Review/Edit View */}
          {editingPlan && displayPlan ? (
            <div className="p-2 space-y-3">
              <p className="text-[10px] text-[var(--text-muted)]">
                {displayPlan.aiGenerated ? 'AI 建议的分卷方案（可编辑）' : '分卷方案'}
              </p>
              {displayPlan.volumes.map((vol) => (
                <div key={vol.id} className="bg-[var(--bg-surface)]/30 rounded-lg p-2.5">
                  <div className="flex items-center gap-1 mb-2">
                    <span className="text-xs font-medium text-[var(--text-primary)]">📚</span>
                    <input
                      value={vol.title}
                      onChange={(e) => updateVolTitle(vol.id, e.target.value)}
                      className="flex-1 text-xs bg-transparent text-[var(--text-primary)] font-medium
                                 focus:outline-none border-b border-transparent focus:border-[var(--accent)]"
                    />
                    <button onClick={() => removeVolume(vol.id)}
                      className="text-[var(--text-muted)] hover:text-red-400 text-[10px]">✕</button>
                  </div>
                  <div className="space-y-1.5 ml-3">
                    {vol.chapters.map((ch) => (
                      <div key={ch.id} className="flex items-center gap-1 text-[11px]">
                        <span className="text-[var(--text-muted)] flex-shrink-0">📖</span>
                        <input
                          value={ch.title}
                          onChange={(e) => updateChTitle(ch.id, e.target.value)}
                          className="flex-1 bg-transparent text-[var(--text-secondary)]
                                     focus:outline-none border-b border-transparent focus:border-[var(--accent)]"
                        />
                        <input
                          type="number"
                          value={ch.estimatedWords}
                          onChange={(e) => updateChWords(ch.id, parseInt(e.target.value) || 0)}
                          className="w-14 text-right bg-transparent text-[var(--text-muted)]
                                     focus:outline-none border-b border-transparent focus:border-[var(--accent)] [appearance:textfield]
                                     [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          min={500}
                          step={500}
                        />
                        <span className="text-[var(--text-muted)] text-[9px]">字</span>
                        <button onClick={() => removeChapter(ch.id)}
                          className="text-[var(--text-muted)] hover:text-red-400 text-[10px]">✕</button>
                      </div>
                    ))}
                    <button
                      onClick={() => addChapterToVol(vol.id)}
                      className="text-[10px] text-[var(--accent)] hover:text-[var(--accent)] ml-4"
                    >
                      + 添加章
                    </button>
                  </div>
                  <div className="text-right text-[10px] text-[var(--text-muted)] mt-1">
                    本卷预估: {vol.chapters.reduce((sum, c) => sum + c.estimatedWords, 0).toLocaleString()} 字
                  </div>
                </div>
              ))}
              <button
                onClick={addVolume}
                className="w-full py-1.5 text-xs rounded bg-[var(--bg-surface)] text-[var(--text-tertiary)]
                           hover:text-[var(--text-secondary)] transition-colors"
              >
                + 添加卷
              </button>
            </div>
          ) : (
            <div className="py-1">
              {rootNodes.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-xs text-[var(--text-muted)] mb-2">暂无目录</p>
                  <p className="text-[10px] text-[var(--text-muted)]">
                    完成项目设置后，可点击「AI自动分卷」生成章节目录
                  </p>
                </div>
              ) : (
                rootNodes.map((n) => renderTocNode(n, 0))
              )}
            </div>
          )}
        </div>
      )}

      {/* AI Panel */}
      {tab === 'ai' && <AIPanelV2 getEditorSelection={getEditorSelection} replaceEditorSelection={replaceEditorSelection} />}

      {/* Memory */}
      {tab === 'memory' && <MemoryPanel />}
      {tab === 'stats' && <StatsPanel />}
      {showExport && <ExportDialog onClose={() => setShowExport(false)} />}
    </aside>
  )
}

// Helper: format outline nodes as text for AI
function buildOutlineTextFn(nodes: OutlineNode[]): string {
  if (nodes.length === 0) return '（暂无大纲）'

  const rootNodes = nodes.filter(n => n.parentId === null).sort((a, b) => a.order - b.order)
  const getChildren = (parentId: string) =>
    nodes.filter(n => n.parentId === parentId).sort((a, b) => a.order - b.order)

  const lines: string[] = []
  const renderLine = (node: OutlineNode, depth: number) => {
    const indent = '  '.repeat(depth)
    const prefix = node.type === 'main' ? '⏺' : '└'
    lines.push(`${indent}${prefix} ${node.title}`)
    if (node.summary) lines.push(`${indent}   ${node.summary}`)
    getChildren(node.id).forEach(ch => renderLine(ch, depth + 1))
  }
  rootNodes.forEach(n => renderLine(n, 0))
  return lines.join('\n')
}
