import { create } from 'zustand'
import type { GlobalSettings } from '@/types'
import { getSettings, saveSettings as dbSaveSettings } from '@/services/db'

interface SettingsState extends GlobalSettings {
  loaded: boolean
  load: () => Promise<void>
  save: (updates: Partial<GlobalSettings>) => Promise<void>
  toggleTheme: () => void
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  apiKey: '',
  model: 'deepseek-chat',
  defaultTemperature: 0.8,
  defaultMaxTokens: 1024,
  theme: 'dark',
  backupEnabled: false,
  backupInterval: 10,
  backupFolder: '',
  loaded: false,

  load: async () => {
    const existing = await getSettings()
    if (existing) {
      const theme = (existing.theme as string) || 'dark'
      // Sync theme to DOM
      document.documentElement.classList.toggle('light', theme === 'light')
      set({
        apiKey: (existing.apiKey as string) || '',
        model: (existing.model as string) || 'deepseek-chat',
        defaultTemperature: (existing.defaultTemperature as number) ?? 0.8,
        defaultMaxTokens: (existing.defaultMaxTokens as number) ?? 1024,
        theme: theme as 'dark' | 'light',
        backupEnabled: (existing.backupEnabled as boolean) ?? false,
        backupInterval: (existing.backupInterval as number) ?? 10,
        backupFolder: (existing.backupFolder as string) || '',
        loaded: true,
      })
    } else {
      // Initialize with dark theme by default
      document.documentElement.classList.remove('light')
      set({ loaded: true })
    }
  },

  save: async (updates) => {
    const current = get()
    const merged = { ...current, ...updates }
    set(updates)
    // Sync theme to DOM
    if (updates.theme) {
      document.documentElement.classList.toggle('light', updates.theme === 'light')
    }
    await dbSaveSettings({
      id: 'global',
      apiKey: merged.apiKey,
      model: merged.model,
      defaultTemperature: merged.defaultTemperature,
      defaultMaxTokens: merged.defaultMaxTokens,
      theme: merged.theme,
      backupEnabled: merged.backupEnabled,
      backupInterval: merged.backupInterval,
      backupFolder: merged.backupFolder,
    })
  },

  toggleTheme: () => {
    const current = get()
    const newTheme = current.theme === 'dark' ? 'light' : 'dark'
    get().save({ theme: newTheme })
  },
}))
