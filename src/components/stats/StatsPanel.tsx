import { useMemo } from 'react'
import { useProjectStore } from '@/stores/projectStore'
import { useStatsStore } from '@/stores/statsStore'
import { saveChapter } from '@/services/db'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'

export default function StatsPanel() {
  const { currentProject, chapters, updateChapterStatus } = useProjectStore()
  const { dailyStats, loading } = useStatsStore()

  const totalWords = useMemo(() =>
    chapters.reduce((sum, c) => sum + (c.content.replace(/<[^>]*>/g, '').replace(/\s/g, '').length), 0),
    [chapters]
  )

  const completedCount = chapters.filter(c => c.status === 'completed').length
  const completionRate = chapters.length > 0 ? Math.round((completedCount / chapters.length) * 100) : 0

  const chartData = useMemo(() =>
    dailyStats.slice(-30).map(s => ({
      date: s.date.slice(5),
      words: s.wordsAdded,
      total: s.totalWords,
    })),
    [dailyStats]
  )

  const avgDaily = chartData.length > 0
    ? Math.round(chartData.reduce((s, d) => s + d.words, 0) / chartData.length)
    : 0

  const handleStatusToggle = async (ch: typeof chapters[0]) => {
    const newStatus = ch.status === 'completed' ? 'draft' : 'completed'
    const updated = { ...ch, status: newStatus as 'draft' | 'completed', updatedAt: Date.now() }
    await saveChapter(updated)
    updateChapterStatus(ch.id, newStatus as 'draft' | 'completed')
  }

  if (!currentProject) return null

  return (
    <div className="flex flex-col h-full overflow-y-auto p-4 space-y-4">
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">写作统计</h3>

      <div className="grid grid-cols-2 gap-3">
        <StatCard label="总字数" value={totalWords.toLocaleString()} color="indigo" />
        <StatCard label="日均字数" value={avgDaily.toLocaleString()} color="green" />
        <StatCard label="章节完成率" value={`${completionRate}%`} color="purple" />
        <StatCard label="章节总数" value={chapters.length.toString()} color="blue" />
      </div>

      <div>
        <h4 className="text-xs text-[var(--text-tertiary)] mb-2">每日写字趋势（近30天）</h4>
        {chartData.length > 0 ? (
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-panel)',
                    border: '1px solid var(--border-default)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Line type="monotone" dataKey="words" stroke="#818cf8" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)] text-center py-8">
            {loading ? '加载中...' : '开始写作后，每日统计将在此显示'}
          </p>
        )}
      </div>

      <div>
        <h4 className="text-xs text-[var(--text-tertiary)] mb-2">各章节字数</h4>
        <div className="space-y-1.5">
          {chapters.map(ch => {
            const words = (ch.content || '').replace(/<[^>]*>/g, '').replace(/\s/g, '').length
            return (
              <div key={ch.id} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    onClick={() => handleStatusToggle(ch)}
                    className={`flex-shrink-0 w-1.5 h-1.5 rounded-full transition-colors ${
                      ch.status === 'completed' ? 'bg-green-500' : 'bg-yellow-500 hover:bg-green-400'
                    }`}
                    title={ch.status === 'completed' ? '标记为草稿' : '标记为已完成'}
                  />
                  <span className="text-[var(--text-secondary)] truncate">{ch.title}</span>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="text-[var(--text-muted)]">{words.toLocaleString()}字</span>
                  <div className="w-24 h-1.5 bg-[var(--bg-surface)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] rounded-full transition-all"
                      style={{ width: `${Math.min(100, (words / 5000) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  const colorMap: Record<string, string> = {
    indigo: 'border-[var(--accent)]/30 bg-[var(--accent)]/5',
    green: 'border-green-500/30 bg-green-500/5',
    purple: 'border-purple-500/30 bg-purple-500/5',
    blue: 'border-blue-500/30 bg-blue-500/5',
  }
  const textMap: Record<string, string> = {
    indigo: 'text-[var(--accent)]',
    green: 'text-green-400',
    purple: 'text-purple-400',
    blue: 'text-blue-400',
  }

  return (
    <div className={`p-3 rounded-lg border ${colorMap[color]}`}>
      <p className="text-[10px] text-[var(--text-muted)]">{label}</p>
      <p className={`text-lg font-bold ${textMap[color]}`}>{value}</p>
    </div>
  )
}
