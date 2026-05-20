import { useState } from 'react'
import type { WorldEntry } from '@/types'
import { WORLD_TEMPLATES } from '@/types'

interface Props {
  entry: WorldEntry
  onUpdate: (id: string, updates: Partial<WorldEntry>) => void
  onDelete: (id: string) => void
}

const typeColors: Record<string, string> = {
  '人物': 'border-l-blue-500', '地点': 'border-l-green-500',
  '势力': 'border-l-purple-500', '物品': 'border-l-yellow-500',
  '概念': 'border-l-cyan-500', '事件': 'border-l-pink-500',
}
const typeBadgeColors: Record<string, string> = {
  '人物': 'text-blue-400 bg-blue-900/20', '地点': 'text-green-400 bg-green-900/20',
  '势力': 'text-purple-400 bg-purple-900/20', '物品': 'text-yellow-400 bg-yellow-900/20',
  '概念': 'text-cyan-400 bg-cyan-900/20', '事件': 'text-pink-400 bg-pink-900/20',
}

export default function WorldviewCard({ entry, onUpdate, onDelete }: Props) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(entry.name)
  const [notes, setNotes] = useState(entry.notes)
  const [attrs, setAttrs] = useState<Record<string, string>>({ ...entry.attributes })
  const [tags, setTags] = useState(entry.tags.join(', '))

  const template = WORLD_TEMPLATES.find(t => t.type === entry.type)
  const attrDefs = template?.attrs || [
    { key: 'description', label: '描述', placeholder: '输入描述...' },
  ]

  const borderClr = typeColors[entry.type] || 'border-l-gray-500'
  const badgeClr = typeBadgeColors[entry.type] || 'text-[var(--text-tertiary)] bg-[var(--bg-panel)]/20'

  const handleSave = () => {
    onUpdate(entry.id, {
      name: name.trim(),
      notes: notes.trim(),
      attributes: attrs,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
    })
    setEditing(false)
  }

  return (
    <div className={`bg-[var(--bg-surface)]/40 border border-[var(--border-subtle)]/50 border-l-2 ${borderClr} rounded-lg overflow-hidden
      hover:border-[var(--border-default)]/50 transition-colors group`}>
      <div className="p-3 flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-[10px] px-1.5 py-0.5 rounded ${badgeClr}`}>
              {entry.type}
            </span>
            {editing ? (
              <input value={name}
                onChange={(e) => setName(e.target.value)}
                className="text-sm font-medium bg-[var(--bg-surface)] text-[var(--text-primary)] px-1.5 py-0.5 rounded
                           focus:outline-none focus:ring-1 focus:ring-[var(--accent)] flex-1"
                autoFocus />
            ) : (
              <h4 className="text-sm font-medium text-[var(--text-primary)] truncate">{entry.name}</h4>
            )}
          </div>

          {editing ? (
            <div className="space-y-1.5 mt-2">
              {attrDefs.map((def: { key: string; label: string; placeholder: string }) => (
                <div key={def.key} className="flex items-center gap-2">
                  <label className="text-[10px] text-gray-500 w-12 flex-shrink-0 text-right">{def.label}</label>
                  <input value={attrs[def.key] || ''}
                    onChange={(e) => setAttrs((prev) => ({ ...prev, [def.key]: e.target.value }))}
                    placeholder={def.placeholder}
                    className="flex-1 text-xs bg-gray-700 border border-gray-600 rounded px-1.5 py-0.5
                               text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500" />
                </div>
              ))}
              <div className="flex items-center gap-2">
                <label className="text-[10px] text-[var(--text-muted)] w-12 flex-shrink-0 text-right">标签</label>
                <input value={tags} onChange={(e) => setTags(e.target.value)}
                  placeholder="逗号分隔"
                  className="flex-1 text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5
                             text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]" />
              </div>
              <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="备注..." rows={3}
                className="w-full text-xs bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded px-1.5 py-0.5
                           text-[var(--text-secondary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none" />
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                {attrDefs
                  .filter((def: { key: string; label: string; placeholder: string }) => attrs[def.key])
                  .map((def: { key: string; label: string; placeholder: string }) => (
                    <span key={def.key} className="text-[10px] text-[var(--text-muted)]">
                      <span className="text-[var(--text-muted)]">{def.label}:</span> {attrs[def.key]}
                    </span>
                  ))}
              </div>
              {entry.notes && (
                <p className="text-xs text-[var(--text-tertiary)] mt-1.5 line-clamp-2">{entry.notes}</p>
              )}
              {entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {entry.tags.map((tag) => (
                    <span key={tag} className="text-[9px] px-1.5 py-0.5 bg-[var(--bg-surface)]/50 text-[var(--text-tertiary)] rounded-full">
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-0.5 flex-shrink-0 ml-2">
          <button
            onClick={() => {
              if (editing) handleSave()
              else { setName(entry.name); setNotes(entry.notes); setAttrs({ ...entry.attributes }); setTags(entry.tags.join(', ')); setEditing(true) }
            }}
            className="p-1 text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
            title={editing ? '保存' : '编辑'}>
            {editing ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 6L9 17l-5-5" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            )}
          </button>
          <button onClick={() => onDelete(entry.id)}
            className="p-1 text-[var(--text-muted)] hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
            title="删除">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
