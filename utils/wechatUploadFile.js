function cleanFileName(value = '') {
  const baseName = String(value).replace(/\\/g, '/').split('/').pop()?.trim() || ''
  const safeName = baseName.replace(/[\\/:*?"<>|]/g, '_')
  return safeName && safeName !== '.' && safeName !== '..' ? safeName : ''
}

function fileSystemCall(fileSystem, method, options) {
  return new Promise((resolve, reject) => {
    fileSystem[method]({
      ...options,
      success: resolve,
      fail: reject
    })
  })
}

function originalUpload(filePath) {
  return {
    filePath,
    cleanup: async () => {}
  }
}

export async function prepareNamedWechatUpload(filePath, fileName = '') {
  const wechat = globalThis.wx
  const fileSystem = wechat?.getFileSystemManager?.()
  const userDataPath = wechat?.env?.USER_DATA_PATH
  const safeName = cleanFileName(fileName)
  if (!fileSystem || !userDataPath || !filePath || !safeName) return originalUpload(filePath)

  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const dirPath = `${userDataPath}/design-upload-${unique}`
  const namedFilePath = `${dirPath}/${safeName}`

  try {
    await fileSystemCall(fileSystem, 'mkdir', { dirPath, recursive: true })
    await fileSystemCall(fileSystem, 'copyFile', { srcPath: filePath, destPath: namedFilePath })
  } catch (error) {
    try {
      await fileSystemCall(fileSystem, 'rmdir', { dirPath, recursive: true })
    } catch (cleanupError) {
      // The unique upload directory may not have been created yet.
    }
    throw new Error(`准备微信上传文件失败：${error?.errMsg || error?.message || '无法保留原文件名'}`)
  }

  return {
    filePath: namedFilePath,
    cleanup: async () => {
      try {
        await fileSystemCall(fileSystem, 'rmdir', { dirPath, recursive: true })
      } catch (error) {
        // Upload already finished; cleanup failure must not hide the server response.
      }
    }
  }
}

