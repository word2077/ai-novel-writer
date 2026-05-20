/// <reference types="vite/client" />

interface ElectronAPI {
  saveFile: (filePath: string, data: string) => Promise<boolean>
  readFile: (filePath: string) => Promise<string>
  selectFolder: () => Promise<string | null>
  selectSaveFile: (defaultName: string, filters?: any[]) => Promise<string | null>
  getAppVersion: () => Promise<string>
  isElectron: true
  getPath: (name: 'documents' | 'appData' | 'userData') => Promise<string>
  onBackupTrigger: (callback: () => void) => () => void
  startBackup: (intervalMinutes: number) => Promise<boolean>
  stopBackup: () => Promise<boolean>
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI
  }
}

export {}
