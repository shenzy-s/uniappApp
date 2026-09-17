function text(value) {
  return value == null ? '' : String(value)
}

function fileNameFromPath(filePath) {
  return text(filePath).replace(/\\/g, '/').split('/').pop() || 'upload-file'
}

function parsePayload(value) {
  if (typeof value !== 'string') return value || {}
  try {
    return JSON.parse(value)
  } catch (error) {
    return { message: value }
  }
}

function responseMessage(payload, statusCode) {
  if (!payload || typeof payload !== 'object') return `File upload failed (${statusCode || '-'})`
  if (Array.isArray(payload.detail)) {
    const details = payload.detail
      .map((item) => {
        if (!item || typeof item !== 'object') return text(item).trim()
        const location = Array.isArray(item.loc) ? item.loc.filter((part) => part !== 'body').join('.') : ''
        const message = text(item.msg || item.message || item.detail).trim()
        return [location, message].filter(Boolean).join(': ')
      })
      .filter(Boolean)
      .join('; ')
    if (details) return details
  }
  return text(payload.msg || payload.message || payload.detail).trim() || `File upload failed (${statusCode || '-'})`
}

function normalizedPath(filePath) {
  const value = text(filePath).trim()
  return value.replace(/^file:\/\//i, '')
}

function appPlusUploader() {
  if (typeof plus === 'undefined' || !plus.uploader || typeof plus.uploader.createUpload !== 'function') return null
  return plus.uploader
}

/**
 * App-Plus has a native uploader with an explicit multipart key. Returning
 * null keeps callers on uni.uploadFile for H5 and mini-program runtimes.
 */
export function uploadMultipartFile({
  url,
  filePath,
  fileName = '',
  name = 'file',
  formData = {},
  header = {},
  timeout = 120000,
} = {}) {
  const uploader = appPlusUploader()
  if (!uploader) return null

  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      callback(value)
    }
    const fail = (message, extra = {}) => {
      const error = new Error(message || 'File upload failed')
      Object.assign(error, extra)
      finish(reject, error)
    }

    const path = normalizedPath(filePath)
    if (!path) {
      fail('File path is empty')
      return
    }

    let task
    try {
      task = uploader.createUpload(
        url,
        {
          method: 'POST',
          timeout: Math.max(1, Math.ceil(Number(timeout) / 1000)),
        },
        (upload, statusCode) => {
          const numericStatus = Number(statusCode || 0)
          const payload = parsePayload(upload?.responseText)
          if (numericStatus >= 200 && numericStatus < 300) {
            finish(resolve, payload)
            return
          }
          fail(responseMessage(payload, numericStatus), { statusCode: numericStatus, payload })
        }
      )
      if (!task) {
        fail('Unable to create file upload task')
        return
      }

      const added = task.addFile(path, {
        key: name || 'file',
        name: fileName || fileNameFromPath(path),
      })
      if (!added) {
        fail('Unable to read selected file')
        return
      }
      Object.keys(formData || {}).forEach((key) => {
        task.addData(key, text(formData[key]))
      })
      Object.keys(header || {}).forEach((key) => {
        task.setRequestHeader(key, text(header[key]))
      })
      task.start()
    } catch (error) {
      fail(error?.message || 'File upload failed', { cause: error })
    }
  })
}

export function uploadMultipartFiles({
  url,
  files = [],
  name = 'files',
  formData = {},
  header = {},
  timeout = 120000,
} = {}) {
  const uploader = appPlusUploader()
  if (!uploader) return null

  return new Promise((resolve, reject) => {
    let settled = false
    const finish = (callback, value) => {
      if (settled) return
      settled = true
      callback(value)
    }
    const fail = (message, extra = {}) => {
      const error = new Error(message || 'File upload failed')
      Object.assign(error, extra)
      finish(reject, error)
    }

    const uploadFiles = Array.isArray(files) ? files.filter(Boolean) : []
    if (!uploadFiles.length) {
      fail('No files selected')
      return
    }

    let task
    try {
      task = uploader.createUpload(
        url,
        {
          method: 'POST',
          timeout: Math.max(1, Math.ceil(Number(timeout) / 1000)),
        },
        (upload, statusCode) => {
          const numericStatus = Number(statusCode || 0)
          const payload = parsePayload(upload?.responseText)
          if (numericStatus >= 200 && numericStatus < 300) {
            finish(resolve, payload)
            return
          }
          fail(responseMessage(payload, numericStatus), { statusCode: numericStatus, payload })
        }
      )
      if (!task) {
        fail('Unable to create file upload task')
        return
      }

      for (const file of uploadFiles) {
        const path = normalizedPath(file.filePath)
        if (!path) {
          fail('File path is empty')
          return
        }
        const added = task.addFile(path, {
          key: name || 'files',
          name: file.fileName || fileNameFromPath(path),
        })
        if (!added) {
          fail(`Unable to read selected file: ${file.fileName || fileNameFromPath(path)}`)
          return
        }
      }
      Object.keys(formData || {}).forEach((key) => {
        task.addData(key, text(formData[key]))
      })
      Object.keys(header || {}).forEach((key) => {
        task.setRequestHeader(key, text(header[key]))
      })
      task.start()
    } catch (error) {
      fail(error?.message || 'File upload failed', { cause: error })
    }
  })
}
