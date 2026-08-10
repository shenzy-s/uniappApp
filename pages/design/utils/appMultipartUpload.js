function text(value) {
  return value == null ? '' : String(value).trim()
}

export function canUseAppMultipartUpload() {
  return typeof plus !== 'undefined' && Boolean(plus.uploader?.createUpload)
}

function uploadPathCandidates(filePath) {
  const raw = text(filePath)
  const candidates = [raw]
  if (!raw) return candidates
  try {
    const localPath = plus.io?.convertAbsoluteFileSystem?.(raw)
    if (localPath) candidates.push(localPath)
  } catch (_) {}
  if (raw.startsWith('/')) candidates.push(`file://${raw}`)
  return [...new Set(candidates.filter(Boolean))]
}

export function appMultipartUpload({
  url,
  filePath,
  fileName = '',
  fieldName = 'file',
  formData = {},
  header = {},
}) {
  return new Promise((resolve, reject) => {
    try {
      const task = plus.uploader.createUpload(
        url,
        { method: 'POST' },
        (upload, statusCode) => {
          resolve({
            statusCode: Number(statusCode || 0),
            data: upload?.responseText || '',
          })
        },
      )

      Object.entries(header || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) task.setRequestHeader(key, String(value))
      })
      Object.entries(formData || {}).forEach(([key, value]) => {
        if (value !== undefined && value !== null) task.addData(key, String(value))
      })

      const options = { key: fieldName }
      if (text(fileName)) options.name = text(fileName)
      const added = uploadPathCandidates(filePath).some((path) => task.addFile(path, options))
      if (!added) {
        task.abort()
        reject(new Error(`App 无法读取待上传文件：${text(fileName) || text(filePath) || '未知文件'}`))
        return
      }
      task.start()
    } catch (error) {
      reject(new Error(text(error?.message || error) || 'App 文件上传任务创建失败'))
    }
  })
}
