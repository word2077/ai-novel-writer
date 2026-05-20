import { useState, useRef, useCallback, useEffect } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { useToast } from '@/components/shared/Toast'
import { generateStream } from '@/services/deepseek'
import { buildMemoryContext, generateChapterSummary, extractKeyEvents } from '@/services/memory'
import { checkConsistency, type Contradiction } from '@/services/consistency'
import type { ChapterSummary } from '@/types'

type EditMode = 'continue' | 'polish' | 'expand' | 'contract'

interface AIPanelV2Props {
  getEditorSelection?: () => { text: string; from: number; to: number } | null
  replaceEditorSelection?: (from: number, to: number, text: string) => void
}

export default function AIPanelV2({ getEditorSelection, replaceEditorSelection }: AIPanelV2Props) {
  const { currentProject, currentChapter, appendToEditor } = useProjectStore()
  const { apiKey, model, defaultTemperature, defaultMaxTokens } = useSettingsStore()
  const { toast } = useToast()
  const { setCurrentContext, addSummary, addKeyEvent, worldview } = useMemoryStore()

  const [temperature, setTemperature] = useState(defaultTemperature)
  const [maxTokens, setMaxTokens] = useState(defaultMaxTokens)
  const [mode, setMode] = useState<EditMode>('continue')
  const [generating, setGenerating] = useState(false)
  const [generatedText, setGeneratedText] = useState('')
  const [plannerResult, setPlannerResult] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const outputRef = useRef<HTMLDivElement>(null)
  const selectionRef = useRef<{ text: string; from: number; to: number } | null>(null)

  // ─── Consistency check state ────────────────────────
  const [consistencyResult, setConsistencyResult] = useState<Contradiction[] | null>(null)
  const [checkingConsistency, setCheckingConsistency] = useState(false)

  // ─── Suggestions state ───────────────────────────────
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [generatingSuggestions, setGeneratingSuggestions] = useState(false)
  const sugAbortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    setTemperature(defaultTemperature)
    setMaxTokens(defaultMaxTokens)
  }, [defaultTemperature, defaultMaxTokens])

  // ─── Helpers ─────────────────────────────────────────
  function parseSuggestions(text: string): string[] {
    const lines = text.split('\n').filter(l => /^[1-3][.、)]/.test(l.trim()) || l.startsWith('1.'))
    return lines.map(l => l.trim().replace(/^[1-3][.、)]\s*/, '')).filter(Boolean)
  }

  // ─── AI Edit (selection-aware) ───────────────────────
  const handleEdit = useCallback(async () => {
    if (!apiKey || !currentProject || !currentChapter) return

    setGenerating(true)
    setGeneratedText('')
    setConsistencyResult(null)
    const abort = new AbortController()
    abortRef.current = abort

    // Check for selected text
    selectionRef.current = getEditorSelection?.() ?? null
    const sel = selectionRef.current

    const textContent = currentChapter.content.replace(/<[^>]*>/g, '')

    // Build memory context
    let memoryCtx = null
    try {
      memoryCtx = await buildMemoryContext({
        projectId: currentProject.id,
        currentChapterTitle: currentChapter.title,
        currentContent: currentChapter.content,
      })
      setCurrentContext(memoryCtx)
    } catch { /* ok */ }

    const worldviewSection = memoryCtx?.worldview ? `\n【世界观】\n${memoryCtx.worldview}\n` : ''
    const outlineSection = memoryCtx?.outline ? `\n【大纲】\n${memoryCtx.outline}\n` : ''
    const eventsSection = memoryCtx?.keyEvents ? `\n【关键事件】\n${memoryCtx.keyEvents}\n` : ''
    const summariesSection = memoryCtx?.recentSummaries ? `\n【前文摘要】\n${memoryCtx.recentSummaries}\n` : ''

    const style = currentProject.stylePrompt || '流畅自然的中文小说风格'

    const modeInstructions: Record<EditMode, string> = {
      continue: '请续写接下来的内容，保持一致的风格和语气。只输出续写正文，不要解释。',
      polish: sel ? '请润色以下选中的文本，改善文笔、修正语病、增强文学性，但保持原意不变。只输出润色后的文本。' : '请润色以下内容，改善文笔、修正语病、增强文学性，但保持原意不变。只输出润色后的文本。',
      expand: sel ? '请扩写以下选中的内容，增加细节描写、环境渲染、心理活动等，使内容更加丰满。保持风格一致。' : '请扩写以下内容，增加细节描写、环境渲染、心理活动等，使内容更加丰满。保持风格一致。',
      contract: sel ? '请精简以下选中的内容，删除冗余描写和水词，保留核心情节和对话，使其更加凝练。' : '请精简以下内容，删除冗余描写和水词，保留核心情节和对话，使其更加凝练。',
    }

    const systemPrompt = `你是一位专业的小说家。${style}
${worldviewSection}${outlineSection}${eventsSection}
${modeInstructions[mode]}`

    // Use selected text if available, otherwise use tail of chapter
    const targetText = sel ? sel.text : textContent.slice(-3000) || '（开始写作）'
    const textLabel = sel ? '【选中文本】' : '【当前正文】'

    const userPrompt = `${summariesSection}
${textLabel}
${targetText}

${modeInstructions[mode]}`

    let fullText = ''

    await generateStream({
      apiKey,
      model,
      temperature: mode === 'polish' ? 0.5 : temperature,
      maxTokens: mode === 'expand' ? maxTokens * 2 : maxTokens,
      systemPrompt,
      userPrompt,
      signal: abort.signal,
      onChunk: (text) => {
        fullText += text
        setGeneratedText(fullText)
        if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight
      },
      onDone: () => { setGenerating(false); abortRef.current = null },
      onError: (err) => {
        setGenerating(false); abortRef.current = null
        setGeneratedText((prev) => prev + `\n\n[错误] ${err.message}`)
        toast('error', `AI调用失败: ${err.message}`)
      },
    })
  }, [apiKey, model, temperature, maxTokens, mode, currentProject, currentChapter, setCurrentContext, getEditorSelection])

  // ─── AI Summary ───────────────────────────────────────
  const handleGenerateSummary = async () => {
    if (!apiKey || !currentProject || !currentChapter) return
    setGenerating(true)
    try {
      const summary = await generateChapterSummary({
        apiKey, chapter: currentChapter, projectStyle: currentProject.stylePrompt,
      })
      const summaryEntry: ChapterSummary = {
        id: crypto.randomUUID(),
        chapterId: currentChapter.id,
        projectId: currentProject.id,
        chapterTitle: currentChapter.title,
        chapterOrder: currentChapter.order,
        summary,
        keywords: [],
        createdAt: Date.now(),
      }
      await addSummary(summaryEntry)
      const events = await extractKeyEvents({
        apiKey, chapter: currentChapter, projectStyle: currentProject.stylePrompt,
      })
      for (const evt of events) {
        await addKeyEvent({
          id: crypto.randomUUID(),
          projectId: currentProject.id,
          chapterId: currentChapter.id,
          title: evt.title, description: evt.description,
          importance: evt.importance, createdAt: Date.now(),
        })
      }
      setGeneratedText('摘要与关键事件已生成，可在「记忆」面板查看。')
    } catch (err) {
      setGeneratedText(`生成失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setGenerating(false)
    }
  }

  // ─── Consistency Check ────────────────────────────────
  const handleConsistencyCheck = async () => {
    if (!apiKey || !generatedText || worldview.length === 0) return
    setCheckingConsistency(true)
    try {
      const result = await checkConsistency({
        apiKey,
        model: model || 'deepseek-chat',
        worldview,
        generatedText,
      })
      setConsistencyResult(result)
    } catch (err) {
      toast('error', `一致性检查失败: ${err instanceof Error ? err.message : '未知错误'}`)
    } finally {
      setCheckingConsistency(false)
    }
  }

  // ─── Inspiration Suggestions ──────────────────────────
  const handleInspiration = useCallback(async () => {
    if (!apiKey || !currentChapter) return
    const abort = new AbortController()
    sugAbortRef.current = abort
    setGeneratingSuggestions(true)
    setSuggestions([])

    const textContent = currentChapter.content.replace(/<[^>]*>/g, '')
    const lastText = textContent.slice(-2000) || '（尚未开始写作）'

    let fullText = ''
    await generateStream({
      apiKey, model: model || 'deepseek-chat',
      temperature: 0.9, maxTokens: 800,
      systemPrompt: `你是一位创意写作顾问。基于当前情节，给出3条不同的后续发展建议。
格式：
1. 【方向名称】具体发展建议（1-3句话）
2. 【方向名称】具体发展建议（1-3句话）
3. 【方向名称】具体发展建议（1-3句话）

要求：
- 3条各代表不同的叙事方向
- 保持与已有设定的连贯性
- 每条建议具体、可执行`,
      userPrompt: `【当前章节】${currentChapter.title}
【当前情节末尾】
${lastText}

请给出3条不同的后续情节发展建议：`,
      signal: abort.signal,
      onChunk: (text) => { fullText += text; setSuggestions(parseSuggestions(fullText)) },
      onDone: () => { setGeneratingSuggestions(false); sugAbortRef.current = null },
      onError: (err) => {
        setGeneratingSuggestions(false); sugAbortRef.current = null
        toast('error', `灵感生成失败: ${err.message}`)
      },
    })
  }, [apiKey, model, currentChapter])

  // ─── AI Planner ──────────────────────────────────────
  const handlePlanner = async () => {
    if (!apiKey || !currentProject) return
    setGenerating(true)
    setPlannerResult('')
    try {
      const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [{
            role: 'system',
            content: '你是一位小说结构规划师。分析项目当前状态（已有章节数、大纲等），给出分卷分章建议。',
          }, {
            role: 'user',
            content: `项目：${currentProject.name}\n风格：${currentProject.stylePrompt}\n已有大纲节点数：...（请在设置中规划）\n请建议：建议总卷数、每卷章数、关键转折点位置。`,
          }],
          temperature: 0.6, max_tokens: 1000, stream: false,
        }),
      })
      const data = await response.json()
      setPlannerResult(data.choices?.[0]?.message?.content?.trim() || '无响应')
    } catch (err) {
      setPlannerResult(`错误: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setGenerating(false)
    }
  }

  // ─── Insert text into editor ──────────────────────────
  const handleInsert = () => {
    const sel = selectionRef.current
    if (sel && replaceEditorSelection && mode !== 'continue') {
      replaceEditorSelection(sel.from, sel.to, generatedText)
    } else {
      appendToEditor(generatedText)
    }
    selectionRef.current = null
    setGeneratedText('')
  }

  const sel = getEditorSelection?.() ?? null

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!apiKey && (
          <div className="text-xs text-yellow-500 bg-yellow-500/10 border border-yellow-500/20 rounded p-2">
            请先在项目列表页 ⚙️ 设置中配置 API Key
          </div>
        )}

        {/* Edit mode selector */}
        <div className="grid grid-cols-2 gap-1.5">
          {([
            ['continue', '续写'],
            ['polish', '润色'],
            ['expand', '扩写'],
            ['contract', '缩减'],
          ] as [EditMode, string][]).map(([v, label]) => (
            <button key={v}
              onClick={() => { setMode(v); setGeneratedText(''); setConsistencyResult(null) }}
              className={`py-1.5 text-xs rounded transition-colors ${
                mode === v
                  ? 'bg-[var(--accent)] text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]'
              }`}>
              {label}
            </button>
          ))}
        </div>

        {/* Selection status indicator */}
        {mode !== 'continue' && !sel && (
          <p className="text-[10px] text-yellow-500 bg-yellow-500/10 border border-yellow-500/20 rounded p-1.5">
            💡 请先在编辑器中选中要{mode === 'polish' ? '润色' : mode === 'expand' ? '扩写' : '精简'}的文字，再点击执行
          </p>
        )}
        {mode !== 'continue' && sel && (
          <p className="text-[10px] text-green-400 bg-green-500/10 border border-green-500/20 rounded p-1.5">
            ✓ 已选中 {sel.text.length} 字: 「{sel.text.slice(0, 50)}{sel.text.length > 50 ? '...' : ''}」
          </p>
        )}

        {/* Params */}
        <div className="space-y-2">
          <div>
            <label className="text-[10px] text-[var(--text-muted)] flex justify-between">
              <span>创造性</span><span className="text-[var(--accent)]">{temperature}</span>
            </label>
            <input type="range" min="0" max="1.5" step="0.1" value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent)] h-1" />
          </div>
          <div>
            <label className="text-[10px] text-[var(--text-muted)] flex justify-between">
              <span>长度</span><span className="text-[var(--accent)]">{maxTokens}t</span>
            </label>
            <select value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value))}
              className="w-full px-2 py-1 text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded text-[var(--text-primary)]
                         focus:outline-none focus:border-[var(--accent)]">
              <option value={256}>256</option>
              <option value={512}>512</option>
              <option value={1024}>1024</option>
              <option value={2048}>2048</option>
            </select>
          </div>
        </div>

        {/* Action buttons */}
        <div className="space-y-1.5">
          <button
            onClick={generating ? () => abortRef.current?.abort() : handleEdit}
            disabled={!apiKey || !currentChapter}
            className={`w-full py-2 rounded text-xs font-medium transition-colors ${
              generating
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-dark)] text-[var(--text-primary)] disabled:opacity-40'
            }`}>
            {generating ? '⏹ 停止' : `✏️ ${mode === 'continue' ? 'AI续写' : mode === 'polish' ? 'AI润色' : mode === 'expand' ? 'AI扩写' : 'AI缩减'}`}
          </button>

          <button
            onClick={handleGenerateSummary}
            disabled={!apiKey || !currentChapter || generating}
            className="w-full py-1.5 rounded text-xs bg-[var(--bg-surface)] text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]
                       transition-colors disabled:opacity-40">
            📋 生成摘要与关键事件
          </button>
        </div>

        {/* Planner */}
        <button
          onClick={handlePlanner}
          disabled={!apiKey || generating}
          className="w-full py-1.5 rounded text-xs bg-purple-600/20 text-purple-400
                     hover:bg-purple-600/40 transition-colors disabled:opacity-40">
          📐 AI 结构规划建议
        </button>
        {plannerResult && (
          <div className="bg-[var(--bg-surface)]/50 border border-[var(--border-subtle)] rounded-lg p-2.5">
            <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">{plannerResult}</p>
          </div>
        )}

        {/* Generated output */}
        {generatedText && (
          <div className="space-y-2">
            <div ref={outputRef}
              className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-lg p-2.5 max-h-48 overflow-y-auto">
              <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{generatedText}</p>
            </div>
            <div className="flex gap-1.5">
              <button onClick={handleInsert}
                disabled={generating}
                className="flex-1 py-1 text-[10px] rounded bg-green-600/20 text-green-400
                           hover:bg-green-600/40 disabled:opacity-40">
                插入正文
              </button>
              <button onClick={() => { setGeneratedText(''); handleEdit() }}
                disabled={generating}
                className="flex-1 py-1 text-[10px] rounded bg-[var(--bg-surface)] text-[var(--text-tertiary)]
                           hover:bg-[var(--bg-surface)] disabled:opacity-40">
                重新生成
              </button>
            </div>

            {/* Consistency check */}
            {worldview.length > 0 && (
              <button
                onClick={() => { setCheckingConsistency(true); handleConsistencyCheck().finally(() => setCheckingConsistency(false)) }}
                disabled={checkingConsistency}
                className="w-full py-1.5 text-xs rounded bg-orange-600/20 text-orange-400
                           hover:bg-orange-600/40 transition-colors disabled:opacity-40">
                {checkingConsistency ? '🔍 检查中...' : `🔍 一致性检查 (${worldview.length}条设定)`}
              </button>
            )}
          </div>
        )}

        {/* Consistency results */}
        {consistencyResult && consistencyResult.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-orange-400">
              ⚠️ 发现 {consistencyResult.length} 处潜在矛盾
            </p>
            {consistencyResult.map((c) => (
              <div key={c.id}
                className={`p-2 rounded border text-xs ${
                  c.severity === 'high'
                    ? 'bg-red-900/20 border-red-500/30 text-red-300'
                    : c.severity === 'medium'
                    ? 'bg-yellow-900/20 border-yellow-500/30 text-yellow-300'
                    : 'bg-[var(--bg-surface)]/30 border-[var(--border-subtle)] text-[var(--text-tertiary)]'
                }`}>
                <div className="flex items-center gap-1 mb-1">
                  <span className={`text-[10px] px-1 rounded ${
                    c.severity === 'high' ? 'bg-red-600/30' :
                    c.severity === 'medium' ? 'bg-yellow-600/30' : 'bg-[var(--bg-surface)]/50'
                  }`}>
                    {c.severity === 'high' ? '严重' : c.severity === 'medium' ? '中等' : '轻微'}
                  </span>
                  <span className="font-medium">{c.location.slice(0, 60)}{c.location.length > 60 ? '...' : ''}</span>
                </div>
                <p className="text-[11px] mb-1">矛盾: {c.contradiction}</p>
                <p className="text-[10px] text-[var(--text-muted)]">建议: {c.suggestion}</p>
              </div>
            ))}
          </div>
        )}
        {consistencyResult && consistencyResult.length === 0 && (
          <p className="text-xs text-green-400">✅ 未发现与世界观的矛盾</p>
        )}

        {/* Inspiration suggestions */}
        <div className="border-t border-[var(--border-default)] pt-2">
          <button
            onClick={generatingSuggestions ? () => sugAbortRef.current?.abort() : () => handleInspiration()}
            disabled={!apiKey || !currentChapter}
            className={`w-full py-1.5 rounded text-xs font-medium transition-colors ${
              generatingSuggestions
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'bg-purple-600/20 text-purple-400 hover:bg-purple-600/40'
            } disabled:opacity-40`}>
            {generatingSuggestions ? '⏹ 停止' : '💡 情节发展建议'}
          </button>
        </div>
        {suggestions.length > 0 && (
          <div className="space-y-1.5">
            {suggestions.map((s, i) => (
              <div key={i} className="bg-purple-900/20 border border-purple-500/20 rounded-lg p-2">
                <p className="text-xs text-purple-300 leading-relaxed">{i + 1}. {s}</p>
                <button
                  onClick={() => {
                    appendToEditor(`\n\n> 💡 灵感建议${i + 1}: ${s}\n`)
                    toast('success', '已插入灵感备注')
                  }}
                  className="mt-1 text-[10px] text-purple-500 hover:text-purple-300 transition-colors">
                  📝 插入为灵感备注
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
