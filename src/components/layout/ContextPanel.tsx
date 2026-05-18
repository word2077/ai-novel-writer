import { useState } from 'react'
import AIPanel from '@/components/ai/AIPanel'
import MemoryPanel from '@/components/memory/MemoryPanel'

export default function ContextPanel() {
  const [view, setView] = useState<'ai' | 'memory'>('ai')

  return (
    <aside className="w-[320px] bg-gray-900 border-l border-gray-800 flex flex-col flex-shrink-0">
      {/* Toggle */}
      <div className="flex border-b border-gray-800">
        <button
          onClick={() => setView('ai')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            view === 'ai'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-gray-800/30'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          AI 续写
        </button>
        <button
          onClick={() => setView('memory')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            view === 'memory'
              ? 'text-indigo-400 border-b-2 border-indigo-500 bg-gray-800/30'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          记忆库
        </button>
      </div>

      {view === 'ai' ? <AIPanel /> : <MemoryPanel />}
    </aside>
  )
}
