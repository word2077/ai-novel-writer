const API_BASE = 'https://api.deepseek.com/v1/chat/completions'

export interface GenerateOptions {
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
  systemPrompt: string
  userPrompt: string
  onChunk: (text: string) => void
  onDone: () => void
  onError: (error: Error) => void
  signal?: AbortSignal
}

export async function generateStream(options: GenerateOptions) {
  const { apiKey, model, temperature, maxTokens, systemPrompt, userPrompt, onChunk, onDone, onError, signal } = options

  try {
    const response = await fetch(API_BASE, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature,
        max_tokens: maxTokens,
        stream: true,
      }),
      signal,
    })

    if (!response.ok) {
      const errBody = await response.text().catch(() => '')
      throw new Error(`API 错误 (${response.status}): ${errBody}`)
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('无法读取响应流')

    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        const trimmed = line.trim()
        if (!trimmed || !trimmed.startsWith('data: ')) continue

        const data = trimmed.slice(6)
        if (data === '[DONE]') {
          onDone()
          return
        }

        try {
          const parsed = JSON.parse(data)
          const content = parsed.choices?.[0]?.delta?.content
          if (content) onChunk(content)
        } catch {
          // skip malformed chunks
        }
      }
    }

    onDone()
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      onDone()
      return
    }
    onError(err instanceof Error ? err : new Error(String(err)))
  }
}

// ─── Volume/Chapter Plan Generation ─────────────────────

export async function generateVolumeChapterPlan(opts: {
  apiKey: string
  model: string
  storyline: string       // formatted outline text (main lines + branches)
  worldview: string        // formatted worldview text
  stylePrompt: string      // writing style
}): Promise<{
  volumes: { title: string; summary: string; chapters: { title: string; summary: string; estimatedWords: number }[] }[]
}> {
  const { apiKey, model, storyline, worldview, stylePrompt } = opts

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'deepseek-chat',
      messages: [{
        role: 'system',
        content: `你是一位资深的出版编辑。请根据故事骨架和世界观，制定最合理的分卷分章方案。

返回JSON格式：
{
  "volumes": [
    {
      "title": "卷名",
      "summary": "本卷概要",
      "chapters": [
        { "title": "章名", "summary": "本章情节要点", "estimatedWords": 5000 }
      ]
    }
  ]
}

规则：
- 根据故事线的节奏和情节密度合理分卷（一般3-5卷）
- 每卷6-10章，每章预估字数在2000-8000之间
- 高潮章节字数可以偏多，过渡章节可以偏少
- 确保整个故事结构完整连贯
- 只输出JSON，不要其他文字`,
      }, {
        role: 'user',
        content: `【写作风格】${stylePrompt}\n\n【世界观】\n${worldview}\n\n【故事骨架】\n${storyline}\n\n请制定分卷分章方案。`,
      }],
      temperature: 0.6,
      max_tokens: 4000,
      stream: false,
    }),
  })

  if (!response.ok) {
    throw new Error(`API请求失败: ${response.status}`)
  }

  const data = await response.json()
  const raw = data.choices?.[0]?.message?.content?.trim() || ''
  const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim()
  return JSON.parse(cleaned)
}
