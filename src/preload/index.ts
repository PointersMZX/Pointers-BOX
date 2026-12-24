import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import type { DownloadEvent, PBoxApi, UpdateEvent } from '../shared/types'

function subscribe<T>(channel: string, cb: (payload: T) => void): () => void {
  const listener = (_event: IpcRendererEvent, payload: T): void => cb(payload)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

const api: PBoxApi = {
  // v2.6.0：宿主操作系统（preload 仅桌面 Electron 注入；process.platform 运行时必为三值之一）
  platform: process.platform as PBoxApi['platform'],
  getAppVersion: () => ipcRenderer.invoke('app:version'),
  exportConfig: () => ipcRenderer.invoke('config:export'),
  importConfig: () => ipcRenderer.invoke('config:import'),
  listDownloadHistory: () => ipcRenderer.invoke('history:list'),
  clearDownloadHistory: () => ipcRenderer.invoke('history:clear'),
  getData: () => ipcRenderer.invoke('data:snapshot'),
  refreshData: (force?: boolean) => ipcRenderer.invoke('data:refresh', force),
  restoreData: (type) => ipcRenderer.invoke('data:restore', type),
  getUserLinks: () => ipcRenderer.invoke('links:get'),
  setUserLinks: (links) => ipcRenderer.invoke('links:set', links),
  importUserLinks: () => ipcRenderer.invoke('links:import'),
  exportUserLinks: () => ipcRenderer.invoke('links:export'),
  getConfig: () => ipcRenderer.invoke('config:get'),
  setConfig: (patch) => ipcRenderer.invoke('config:set', patch),
  chooseDownloadDir: () => ipcRenderer.invoke('downloads:chooseDir'),
  hasActiveDownloads: () => ipcRenderer.invoke('downloads:hasActive'),
  pickAvatar: () => ipcRenderer.invoke('avatar:pick'),
  openPath: (path) => ipcRenderer.invoke('shell:openPath', path),
  cancelDownload: (id) => ipcRenderer.invoke('downloads:cancel', id),
  pauseDownload: (id) => ipcRenderer.invoke('downloads:pause', id),
  resumeDownload: (id) => ipcRenderer.invoke('downloads:resume', id),
  resetBrowserSession: () => ipcRenderer.invoke('browser:resetSession'),
  copyText: (text) => ipcRenderer.invoke('clipboard:copy', text),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onNavigate: (cb) => subscribe<string>('navigate', cb),
  onDownloadEvent: (cb) => subscribe<DownloadEvent>('download:event', cb),
  onUpdateEvent: (cb) => subscribe<UpdateEvent>('update:event', cb),
  fetchMuxed: (url) => ipcRenderer.invoke('mcx:get', url)
}

contextBridge.exposeInMainWorld('api', api)
