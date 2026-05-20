import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  saveFile: (filePath: string, data: string) =>
    ipcRenderer.invoke('file:save', filePath, data),
  readFile: (filePath: string) =>
    ipcRenderer.invoke('file:read', filePath),
  selectFolder: () =>
    ipcRenderer.invoke('dialog:selectFolder'),
  selectSaveFile: (defaultName: string, filters?: any[]) =>
    ipcRenderer.invoke('dialog:saveFile', defaultName, filters),
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  isElectron: true as const,
  getPath: (name: 'documents' | 'appData' | 'userData') =>
    ipcRenderer.invoke('app:getPath', name),
  onBackupTrigger: (callback: () => void) => {
    const handler = () => callback()
    ipcRenderer.on('backup:trigger', handler)
    return () => { ipcRenderer.removeListener('backup:trigger', handler) }
  },
  startBackup: (intervalMinutes: number) =>
    ipcRenderer.invoke('backup:start', intervalMinutes),
  stopBackup: () =>
    ipcRenderer.invoke('backup:stop'),
})
