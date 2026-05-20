import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron'
import path from 'path'
import fs from 'fs/promises'

const isDev = process.argv.includes('--dev')

let mainWindow: BrowserWindow | null = null
let backupTimer: ReturnType<typeof setInterval> | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 900,
    minHeight: 600,
    title: 'AI小说创作助手',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })
}

// ─── IPC Handlers ────────────────────────────────────────
ipcMain.handle('dialog:selectFolder', async () => {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: '选择项目文件夹',
  })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('dialog:saveFile', async (_event, defaultName: string, filters?: any[]) => {
  if (!mainWindow) return null
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: defaultName,
    filters: filters || [
      { name: 'JSON 备份', extensions: ['json'] },
    ],
  })
  return result.canceled ? null : result.filePath
})

ipcMain.handle('file:save', async (_event, filePath: string, data: string) => {
  await fs.writeFile(filePath, data, 'utf-8')
  return true
})

ipcMain.handle('file:read', async (_event, filePath: string) => {
  return fs.readFile(filePath, 'utf-8')
})

ipcMain.handle('app:version', () => app.getVersion())
ipcMain.handle('app:getPath', (_event, name: string) => {
  return app.getPath(name as any)
})

// ─── Backup Timer ─────────────────────────────────────────
ipcMain.handle('backup:start', (_event, intervalMinutes: number) => {
  if (backupTimer) clearInterval(backupTimer)
  backupTimer = setInterval(() => {
    mainWindow?.webContents.send('backup:trigger')
  }, intervalMinutes * 60 * 1000)
  return true
})

ipcMain.handle('backup:stop', () => {
  if (backupTimer) {
    clearInterval(backupTimer)
    backupTimer = null
  }
  return true
})

// ─── App Lifecycle ────────────────────────────────────────
app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
