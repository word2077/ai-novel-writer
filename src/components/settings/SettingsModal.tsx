import { useState } from 'react'
import { useSettingsStore } from '@/stores/settingsStore'

interface Props { onClose: () => void }

export default function SettingsModal({ onClose }: Props) {
  const { apiKey, model, defaultTemperature, defaultMaxTokens, theme, save, toggleTheme } = useSettingsStore()
  const [key, setKey] = useState(apiKey)
  const [mdl, setMdl] = useState(model)
  const [temp, setTemp] = useState(defaultTemperature)
  const [tokens, setTokens] = useState(defaultMaxTokens)

  const handleSave = async () => {
    await save({
      apiKey: key.trim(),
      model: mdl,
      defaultTemperature: temp,
      defaultMaxTokens: tokens,
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[var(--bg-panel)] border border-[var(--border-default)] rounded-xl p-6 w-[480px]" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-4">全局设置</h2>

        <div className="space-y-4">
          {/* Theme Toggle */}
          <div>
            <label className="text-sm text-[var(--text-tertiary)] mb-1 block">界面主题</label>
            <div className="flex gap-2">
              <button
                onClick={() => theme !== 'dark' && toggleTheme()}
                className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                  theme === 'dark'
                    ? 'bg-[var(--accent)] text-[var(--text-primary)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--text-tertiary)]'
                }`}
              >
                深色
              </button>
              <button
                onClick={() => theme !== 'light' && toggleTheme()}
                className={`flex-1 py-2 text-sm rounded-lg border transition-colors ${
                  theme === 'light'
                    ? 'bg-[var(--accent)] text-[var(--text-primary)] border-[var(--accent)]'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--text-tertiary)]'
                }`}
              >
                浅色
              </button>
            </div>
          </div>

          <div>
            <label className="text-sm text-[var(--text-tertiary)] mb-1 block">DeepSeek API Key</label>
            <input
              type="password" value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]
                         placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label className="text-sm text-[var(--text-tertiary)] mb-1 block">默认模型</label>
            <select value={mdl} onChange={(e) => setMdl(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]
                         focus:outline-none focus:border-[var(--accent)]">
              <option value="deepseek-chat">deepseek-chat</option>
              <option value="deepseek-reasoner">deepseek-reasoner</option>
            </select>
          </div>

          <div>
            <label className="text-sm text-[var(--text-tertiary)] mb-1 flex justify-between">
              <span>默认创造性</span><span className="text-[var(--accent)]">{temp}</span>
            </label>
            <input type="range" min="0" max="1.5" step="0.1" value={temp}
              onChange={(e) => setTemp(parseFloat(e.target.value))}
              className="w-full accent-[var(--accent)]" />
          </div>

          <div>
            <label className="text-sm text-[var(--text-tertiary)] mb-1 flex justify-between">
              <span>默认最大长度</span><span className="text-[var(--accent)]">{tokens} tokens</span>
            </label>
            <select value={tokens} onChange={(e) => setTokens(parseInt(e.target.value))}
              className="w-full px-3 py-2 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg text-[var(--text-primary)]
                         focus:outline-none focus:border-[var(--accent)]">
              <option value={256}>256</option>
              <option value={512}>512</option>
              <option value={1024}>1024</option>
              <option value={2048}>2048</option>
              <option value={4096}>4096</option>
            </select>
          </div>
        </div>

        <div className="flex gap-3 justify-end mt-6">
          <button onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:opacity-80 transition-colors">
            取消
          </button>
          <button onClick={handleSave}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--text-primary)] hover:bg-[var(--accent-dark)] transition-colors">
            保存
          </button>
        </div>
      </div>
    </div>
  )
}
