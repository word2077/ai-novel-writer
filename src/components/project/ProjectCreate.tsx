import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useProjectStore } from '@/stores/projectStore'
import { saveProject } from '@/services/db'
import type { Project } from '@/types'

interface Props { onClose: () => void; onCreated: () => void }

export default function ProjectCreate({ onClose, onCreated }: Props) {
  const { addProject } = useProjectStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [author, setAuthor] = useState('')
  const [stylePrompt, setStylePrompt] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const now = Date.now()
    const project: Project = {
      id: crypto.randomUUID(),
      name: name.trim(),
      author: author.trim() || '未署名',
      stylePrompt: stylePrompt.trim(),
      createdAt: now,
      updatedAt: now,
    }
    await saveProject(project)
    addProject(project)
    onCreated()
    // Navigate to wizard
    navigate(`/project/${project.id}/wizard`)
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 w-[500px]">
        <h2 className="text-xl font-semibold text-white mb-4">创建新项目</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">书名 *</label>
            <input type="text" value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入你的小说书名"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white
                         placeholder-gray-500 focus:outline-none focus:border-indigo-500" autoFocus />
          </div>
          <div>
            <label className="text-sm text-gray-400 mb-1 block">作者</label>
            <input type="text" value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="你的笔名"
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white
                         placeholder-gray-500 focus:outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="text-sm text-gray-400 mb-1 block">写作风格提示词</label>
            <textarea value={stylePrompt}
              onChange={(e) => setStylePrompt(e.target.value)}
              placeholder={`描述你想要的写作风格，例如：
用古龙式的冷峻笔法，对话短促有力，
多用短句和环境烘托，世界观偏黑暗...`}
              rows={4}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white
                         placeholder-gray-500 focus:outline-none focus:border-indigo-500 resize-none" />
          </div>
          <div className="flex gap-3 justify-end">
            <button type="button" onClick={onClose}
              className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700">取消</button>
            <button type="submit" disabled={!name.trim()}
              className="px-4 py-2 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500
                         disabled:opacity-50 disabled:cursor-not-allowed">创建并开始设置</button>
          </div>
        </form>
      </div>
    </div>
  )
}
