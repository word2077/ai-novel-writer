import type { WorldEntry } from '@/types'

export interface Contradiction {
  id: string
  location: string
  contradiction: string
  suggestion: string
  severity: 'high' | 'medium' | 'low'
}

export async function checkConsistency(opts: {
  apiKey: string
  model: string
  worldview: WorldEntry[]
  generatedText: string
  contextText?: string
}): Promise<Contradiction[]> {
  const { apiKey, model, worldview, generatedText, contextText } = opts

  const worldviewText = worldview.map(e => {
    const attrs = Object.entries(e.attributes)
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ')
    const notes = e.notes ? ` | 备注: ${e.notes}` : ''
    return `[${e.type}] ${e.name}${attrs ? ` (${attrs})` : ''}${notes}`
  }).join('\n')

  const response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: model || 'deepseek-chat',
      messages: [{
        role: 'system',
        content: `你是一位严格的小说设定审核员。比对生成的文本和世界观设定，找出所有矛盾之处。

以JSON数组格式返回发现的问题：
[
  {
    "location": "文本中出现矛盾的具体句子（直接引用）",
    "contradiction": "矛盾点说明",
    "suggestion": "修改建议",
    "severity": "high|medium|low"
  }
]

检查：人物名称/属性、地点描述、物品属性、时间线、势力关系、概念规则。
如果一致，返回 []。只输出JSON数组。`,
      }, {
        role: 'user',
        content: `【世界观设定】\n${worldviewText}\n\n【待检查文本】\n${generatedText}${contextText ? `\n\n【上下文】\n${contextText}` : ''}\n\n请检查矛盾点。`,
      }],
      temperature: 0.1,
      max_tokens: 1500,
      stream: false,
    }),
  })

  if (!response.ok) {
    throw new Error(`一致性检查请求失败 (${response.status})`)
  }

  const data = await response.json()
  const raw = data.choices?.[0]?.message?.content?.trim() || '[]'
  try {
    const cleaned = raw.replace(/```json\s*|\s*```/g, '').trim()
    const results = JSON.parse(cleaned)
    return results.map((r: any, i: number) => ({
      id: `contra-${i}-${Date.now()}`,
      location: r.location || '',
      contradiction: r.contradiction || '',
      suggestion: r.suggestion || '',
      severity: r.severity || 'medium',
    }))
  } catch {
    return []
  }
}
