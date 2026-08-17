function text(value) {
  return value == null ? '' : String(value).trim()
}

function runtimeUni() {
  return typeof uni !== 'undefined' ? uni : null
}

function systemInfo() {
  try {
    return runtimeUni()?.getSystemInfoSync?.() || {}
  } catch (error) {
    return {}
  }
}

function isAppPlus() {
  return typeof plus !== 'undefined' && !!plus.io
}

function isWechatMiniProgram() {
  const info = systemInfo()
  return info.uniPlatform === 'mp-weixin' || info.platform === 'mp-weixin' || typeof wx !== 'undefined'
}

function fileNameFromPath(filePath) {
  const value = text(filePath).split(/[?#]/)[0]
  return value.replace(/\\/g, '/').split('/').pop() || ''
}

function extensionFromPath(filePath) {
  const name = fileNameFromPath(filePath)
  const match = name.match(/(\.[a-z0-9]{1,12})$/i)
  return match ? match[1] : ''
}

function sanitizeFileName(fileName) {
  return text(fileName)
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/[. ]+$/g, '')
}

function normalizedFileName(fileName, tempFilePath) {
  const fallback = fileNameFromPath(tempFilePath) || `design-download-${Date.now()}`
  const value = sanitizeFileName(fileName) || sanitizeFileName(fallback)
  return /\.[a-z0-9]{1,12}$/i.test(value) ? value : `${value}${extensionFromPath(tempFilePath)}`
}

function resolveLocalEntry(path) {
  return new Promise((resolve, reject) => {
    plus.io.resolveLocalFileSystemURL(path, resolve, reject)
  })
}

function copyEntry(source, directory, fileName) {
  return new Promise((resolve, reject) => {
    source.copyTo(directory, fileName, resolve, reject)
  })
}

function entryPath(entry) {
  return entry?.toLocalURL?.() || entry?.toURL?.() || entry?.fullPath || ''
}

function uniqueFileName(fileName) {
  const match = fileName.match(/^(.*?)(\.[^.]+)?$/)
  const suffix = match?.[2] || ''
  return `${match?.[1] || 'design-download'}_${Date.now()}${suffix}`
}

async function saveToAppDownloads(tempFilePath, fileName) {
  const source = await resolveLocalEntry(tempFilePath)
  const roots = [
    { path: '_downloads/', label: 'App 公共下载目录' },
  ]
  let lastError

  for (const root of roots) {
    try {
      const directory = await resolveLocalEntry(root.path)
      let entry
      try {
        entry = await copyEntry(source, directory, fileName)
      } catch (error) {
        entry = await copyEntry(source, directory, uniqueFileName(fileName))
      }
      const savedPath = entryPath(entry)
      if (!savedPath) throw new Error('App 下载目录未返回文件路径')
      return {
        savedPath,
        locationText: root.label,
        platform: 'app',
        persisted: true,
      }
    } catch (error) {
      lastError = error
    }
  }

  // Keep an app-private fallback for older runtimes that do not expose the
  // public Downloads entry. Create the directory instead of treating a
  // missing path as a successful download.
  try {
    const appRoot = await resolveLocalEntry('_doc/')
    const directory = await new Promise((resolve, reject) => {
      appRoot.getDirectory('downloads', { create: true }, resolve, reject)
    })
    let entry
    try {
      entry = await copyEntry(source, directory, fileName)
    } catch (error) {
      entry = await copyEntry(source, directory, uniqueFileName(fileName))
    }
    const savedPath = entryPath(entry)
    if (!savedPath) throw new Error('App 应用目录未返回文件路径')
    return {
      savedPath,
      locationText: 'App 应用下载目录',
      platform: 'app',
      persisted: true,
    }
  } catch (error) {
    lastError = error
  }

  throw lastError || new Error('无法写入 App 下载目录')
}

function saveWithUni(tempFilePath) {
  const currentUni = runtimeUni()
  if (typeof currentUni?.saveFile !== 'function') {
    return Promise.reject(new Error('当前端不支持保存文件'))
  }
  return new Promise((resolve, reject) => {
    currentUni.saveFile({
      tempFilePath,
      success: resolve,
      fail: reject,
    })
  })
}

function saveImageToAlbum(tempFilePath) {
  const currentUni = runtimeUni()
  if (typeof currentUni?.saveImageToPhotosAlbum !== 'function') {
    return Promise.reject(new Error('当前端不支持保存到系统相册'))
  }
  return new Promise((resolve, reject) => {
    currentUni.saveImageToPhotosAlbum({
      filePath: tempFilePath,
      success: resolve,
      fail: reject,
    })
  })
}

/**
 * Persist a file returned by uni.downloadFile.
 * App-Plus first copies it to the public Downloads directory. WeChat's
 * sandbox is intentionally reported as such because it cannot write an
 * arbitrary file directly to the phone's public Downloads directory.
 */
export async function persistDownloadedFile({
  tempFilePath,
  fileName = '',
  saveImageToAlbum: preferAlbum = false,
} = {}) {
  const tempPath = text(tempFilePath)
  if (!tempPath) throw new Error('下载文件路径为空')
  const name = normalizedFileName(fileName, tempPath)

  if (isWechatMiniProgram() && preferAlbum) {
    try {
      await saveImageToAlbum(tempPath)
      return {
        filePath: tempPath,
        savedPath: tempPath,
        fileName: name,
        locationText: '系统相册',
        platform: 'mp-weixin',
        persisted: true,
        savedToAlbum: true,
      }
    } catch (error) {
      // Album permission is optional. Keep a durable mini-program copy when
      // the user denies it or the runtime does not expose the API.
    }
  }

  if (isAppPlus()) {
    try {
      const saved = await saveToAppDownloads(tempPath, name)
      return { ...saved, filePath: saved.savedPath, fileName: name }
    } catch (error) {
      // Older App runtimes may not expose the public Downloads directory.
      // Fall back to uni.saveFile so a successful download is never reported
      // without a persisted copy.
    }
  }

  const result = await saveWithUni(tempPath)
  const savedPath = text(result?.savedFilePath || result?.filePath)
  if (!savedPath) throw new Error('保存文件未返回持久路径')
  return {
    filePath: savedPath,
    savedPath,
    fileName: name,
    locationText: isWechatMiniProgram()
      ? '微信小程序本地文件缓存；打开文件后可点右上角“...”保存或分享'
      : '应用文件缓存；请从文件打开页导出',
    platform: isWechatMiniProgram() ? 'mp-weixin' : 'app',
    persisted: Boolean(savedPath),
    savedToAlbum: false,
  }
}

export function openPersistedDownload(result = {}, options = {}) {
  const currentUni = runtimeUni()
  const filePath = text(result.savedPath || result.filePath)
  if (!filePath || typeof currentUni?.openDocument !== 'function') {
    return Promise.reject(new Error('当前端不支持打开文件'))
  }
  const fileType = options.fileType || extensionFromPath(result.fileName).replace(/^\./, '')
  return new Promise((resolve, reject) => {
    const openOptions = {
      filePath,
      showMenu: true,
      success: resolve,
      fail: reject,
    }
    if (fileType) openOptions.fileType = fileType
    currentUni.openDocument(openOptions)
  })
}

export function notifyPersistedDownload(result = {}, fileName = '') {
  const currentUni = runtimeUni()
  const name = text(fileName || result.fileName)
  const content = [
    name ? `${name} 已保存` : '文件已保存',
    text(result.locationText || '本地文件'),
    result.platform === 'app' && text(result.savedPath) ? `路径：${text(result.savedPath)}` : '',
  ].filter(Boolean).join('\n')

  if ((result.platform === 'app' || result.platform === 'mp-weixin') && typeof currentUni?.showModal === 'function') {
    return new Promise((resolve) => {
      currentUni.showModal({
        title: '下载成功',
        content,
        showCancel: false,
        confirmText: '知道了',
        complete: resolve,
      })
    })
  }

  if (typeof currentUni?.showToast === 'function') {
    currentUni.showToast({ title: name ? `${name} 已保存` : '文件已保存', icon: 'success', duration: 2200 })
  }
  return Promise.resolve()
}
