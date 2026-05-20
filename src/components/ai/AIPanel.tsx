import { useState, useRef, useCallback, useEffect } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { useMemoryStore } from '@/stores/memoryStore'
import { generateStream } from '@/services/deepseek'
import { buildMemoryContext } from '@/services/memory'

export default function AIPanel() {
  const { currentProject, currentChapter, appendToEditor } = useProjectStore()
  const { setCurrentContext, loadWorldview, loadSummaries, loadKeyEvents } = useMemoryStore()
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('ds_api_key') || '')
  const [temperature, setTemperature] = useState(0.8)
  const [maxTokens, setMaxTokens] = useState(1024)
  const [generating, setGenerating] = useState(false)
  const [generatedText, setGeneratedText] = useState('')
  const [showMemory, setShowMemory] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const outputRef = useRef<HTMLDivElement>(null)

  // Load memory when project changes
  useEffect(() => {
    if (currentProject) {
      loadWorldview(currentProject.id)
      loadSummaries(currentProject.id)
      loadKeyEvents(currentProject.id)
    }
  }, [currentProject?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleApiKeySave = (key: string) => {
    setApiKey(key)
    localStorage.setItem('ds_api_key', key)
  }

  const handleGenerate = useCallback(async () => {
    if (!apiKey || !currentProject || !currentChapter) return

    setGenerating(true)
    setGeneratedText('')
    const abort = new AbortController()
    abortRef.current = abort

    // Build memory-enhanced prompt
    const textContent = currentChapter.content.replace(/<[^>]*>/g, '')
    let memoryCtx = null
    try {
      memoryCtx = await buildMemoryContext({
        projectId: currentProject.id,
        currentChapterTitle: currentChapter.title,
        currentContent: currentChapter.content,
      })
      setCurrentContext(memoryCtx)
    } catch {
      // Memory build failed, use simple context
    }

    // Assemble prompts
    const worldviewSection = memoryCtx?.worldview
      ? `\n【世界观与设定】\n${memoryCtx.worldview}\n` : ''

    const outlineSection = memoryCtx?.outline
      ? `\n【当前大纲】\n${memoryCtx.outline}\n` : ''

    const eventsSection = memoryCtx?.keyEvents
      ? `\n【关键事件时间线】\n${memoryCtx.keyEvents}\n` : ''

    const summariesSection = memoryCtx?.recentSummaries
      ? `\n【近期章节摘要】\n${memoryCtx.recentSummaries}\n` : ''

    const excerptsSection = memoryCtx?.relatedExcerpts
      ? `\n【相关历史片段】\n${memoryCtx.relatedExcerpts}\n` : ''

    const systemPrompt = `你是一位专业的小说家，擅长${currentProject.stylePrompt}风格创作。
请根据提供的世界观、人物设定、情节背景和当前正文，用一致的风格和语气续写。只输出续写正文，不要添加解释、评价或元信息。

${worldviewSection}
${outlineSection}
${eventsSection}
【写作要求】
- 保持与设定一致，人物性格不偏移
- 行文风格流畅自然，避免AI感
- 如需引入新设定，需符合现有世界观`

    const userPrompt = `【小说标题】${currentProject.name}
【写作风格】${currentProject.stylePrompt}

${summariesSection}
${excerptsSection}
【当前正文】
${textContent.slice(-2000) || '（开始写作）'}

请从上述内容继续续写：`

    let fullText = ''

    await generateStream({
      apiKey,
      model: 'deepseek-chat',
      temperature,
      maxTokens,
      systemPrompt,
      userPrompt,
      signal: abort.signal,
      onChunk: (text) => {
        fullText += text
        setGeneratedText(fullText)
        if (outputRef.current) {
          outputRef.current.scrollTop = outputRef.current.scrollHeight
        }
      },
      onDone: () => {
        setGenerating(false)
        abortRef.current = null
      },
      onError: (err) => {
        setGenerating(false)
        abortRef.current = null
        setGeneratedText((prev) => prev + `\n\n[错误] ${err.message}`)
      },
    })
  }, [apiKey, currentProject, currentChapter, temperature, maxTokens, setCurrentContext])

  const handleStop = () => {
    abortRef.current?.abort()
    setGenerating(false)
  }

  const handleInsert = () => {
    if (generatedText.trim()) {
      appendToEditor(generatedText)
      setGeneratedText('')
    }
  }

  const handleRetry = () => {
    setGeneratedText('')
    handleGenerate()
  }

  const maskedKey = apiKey ? apiKey.slice(0, 4) + '...' + apiKey.slice(-4) : ''

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-800 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-300">AI 续写助手</h3>
        <button
          onClick={() => setShowMemory(!showMemory)}
          className={`text-xs px-2 py-1 rounded transition-colors ${
            showMemory
              ? 'bg-indigo-600/30 text-indigo-400'
              : 'bg-gray-800 text-gray-500 hover:text-gray-300'
          }`}
        >
          记忆
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* API Key */}
        <div>
          <label className="text-xs text-gray-500 mb-1 block">DeepSeek API Key</label>
          {apiKey ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400 bg-gray-800 px-2 py-1 rounded flex-1 truncate">
                {maskedKey}
              </span>
              <button
                onClick={() => handleApiKeySave('')}
                className="text-xs text-gray-600 hover:text-red-400 transition-colors"
              >
                清除
              </button>
            </div>
          ) : (
            <input
              type="password"
              placeholder="sk-..."
              onBlur={(e) => {
                if (e.target.value.trim()) handleApiKeySave(e.target.value.trim())
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                  handleApiKeySave(e.currentTarget.value.trim())
                }
              }}
              className="w-full px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded
                         text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
            />
          )}
        </div>

        {/* Parameters */}
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500 mb-1 flex justify-between">
              <span>创造性</span>
              <span className="text-indigo-400">{temperature}</span>
            </label>
            <input
              type="range"
              min="0"
              max="1.5"
              step="0.1"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex justify-between text-[10px] text-gray-600 mt-0.5">
              <span>严谨</span><span>创意</span>
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 flex justify-between">
              <span>最大长度</span>
              <span className="text-indigo-400">{maxTokens} tokens</span>
            </label>
            <select
              value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value))}
              className="w-full px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded
                         text-white focus:outline-none focus:border-indigo-500"
            >
              <option value={256}>256</option>
              <option value={512}>512</option>
              <option value={1024}>1024</option>
              <option value={2048}>2048</option>
            </select>
          </div>
        </div>

        {/* Generate button */}
        <button
          onClick={generating ? handleStop : handleGenerate}
          disabled={!apiKey || !currentChapter}
          className={`w-full py-2 rounded-lg text-sm font-medium transition-colors
            ${generating
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
        >
          {generating ? '停止生成' : 'AI 续写'}
        </button>

        {/* Generated output */}
        {generatedText && (
          <div className="space-y-3">
            <div
              ref={outputRef}
              className="bg-gray-900 border border-gray-800 rounded-lg p-3 max-h-64 overflow-y-auto"
            >
              <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">
                {generatedText}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleInsert}
                disabled={generating}
                className="flex-1 py-1.5 text-xs rounded bg-green-600/20 text-green-400
                           hover:bg-green-600/40 transition-colors disabled:opacity-40"
              >
                插入正文
              </button>
              <button
                onClick={handleRetry}
                disabled={generating}
                className="flex-1 py-1.5 text-xs rounded bg-gray-800 text-gray-400
                           hover:bg-gray-700 transition-colors disabled:opacity-40"
              >
                重新生成
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
