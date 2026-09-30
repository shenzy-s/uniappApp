let androidFileRequestCode = 8460

function text(value) {
  return value == null ? '' : String(value).trim()
}

function runtimeUni() {
  return typeof uni !== 'undefined' ? uni : null
}

function isAndroidApp() {
  const currentUni = runtimeUni()
  const info = currentUni?.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined' && Boolean(plus.android)
}

export function isFilePickerCancel(error) {
  const message = text(readErrorValue(error, 'errMsg') || readErrorValue(error, 'message') || error).toLowerCase()
  return Boolean(readErrorValue(error, 'cancelled')) || message.includes('cancel') || message.includes('\u53d6\u6d88')
}

export function filePickerErrorMessage(error) {
  const values = [
    readErrorValue(error, 'errMsg'),
    readErrorValue(error, 'message'),
    readErrorValue(error, 'getMessage'),
    readErrorValue(error, 'getLocalizedMessage'),
    error
  ]
  for (const value of values) {
    const message = text(value)
    if (!message || isFilePickerCancel({ message }) || /^[a-z]$/i.test(message)) continue
    return message
  }
  return '\u6587\u4ef6\u9009\u62e9\u5931\u8d25'
}

function readErrorValue(error, key) {
  try {
    const value = error?.[key]
    return typeof value === 'function' ? value.call(error) : value
  } catch (readError) {
    return ''
  }
}

function androidDisplayName(uri) {
  try {
    const main = plus.android.runtimeMainActivity()
    const resolver = main.getContentResolver()
    plus.android.importClass(resolver)
    const OpenableColumns = plus.android.importClass('android.provider.OpenableColumns')
    const cursor = resolver.query(uri, null, null, null, null)
    if (!cursor) return ''
    plus.android.importClass(cursor)
    try {
      const index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
      if (index >= 0 && cursor.moveToFirst()) return text(cursor.getString(index))
    } finally {
      cursor.close()
    }
  } catch (error) {
    return ''
  }
  return ''
}

function fileNameFromPath(path) {
  return text(path).replace(/\\/g, '/').split('/').pop() || ''
}

function androidFileName(uri) {
  const displayName = androidDisplayName(uri)
  if (displayName) return displayName
  const raw = text(uri?.getLastPathSegment?.() || uri)
  try {
    return decodeURIComponent(fileNameFromPath(raw)) || `attachment-${Date.now()}`
  } catch (error) {
    return fileNameFromPath(raw) || `attachment-${Date.now()}`
  }
}

function safeCacheName(fileName) {
  return text(fileName || `attachment-${Date.now()}`).replace(/[\\/:*?"<>|]+/g, '_')
}

function copyAndroidUri(uri, fileName) {
  return new Promise((resolve, reject) => {
    let inputStream
    let outputStream
    let inputChannel
    let outputChannel
    try {
      const main = plus.android.runtimeMainActivity()
      const resolver = main.getContentResolver()
      plus.android.importClass(resolver)
      inputStream = resolver.openInputStream(uri)
      if (!inputStream) throw new Error('\u65e0\u6cd5\u8bfb\u53d6\u6240\u9009\u6587\u4ef6')
      plus.android.importClass(inputStream)

      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const outFile = new File(main.getCacheDir(), `${Date.now()}_${safeCacheName(fileName)}`)
      outputStream = new FileOutputStream(outFile)
      plus.android.importClass(outputStream)

      try {
        const Channels = plus.android.importClass('java.nio.channels.Channels')
        inputChannel = Channels.newChannel(inputStream)
        outputChannel = outputStream.getChannel()
        plus.android.importClass(inputChannel)
        plus.android.importClass(outputChannel)
        let position = 0
        let copied = Number(outputChannel.transferFrom(inputChannel, position, 1024 * 1024))
        while (copied > 0) {
          position += copied
          copied = Number(outputChannel.transferFrom(inputChannel, position, 1024 * 1024))
        }
        if (position <= 0) {
          let value = inputStream.read()
          while (value !== -1) {
            outputStream.write(value)
            value = inputStream.read()
          }
        }
      } catch (channelError) {
        let value = inputStream.read()
        while (value !== -1) {
          outputStream.write(value)
          value = inputStream.read()
        }
      }
      outputStream.flush()
      resolve(outFile.getAbsolutePath())
    } catch (error) {
      reject(error)
    } finally {
      try { inputChannel?.close?.() } catch (error) {}
      try { outputChannel?.close?.() } catch (error) {}
      try { inputStream?.close?.() } catch (error) {}
      try { outputStream?.close?.() } catch (error) {}
    }
  })
}

async function resolveAndroidUri(uri) {
  const name = androidFileName(uri)
  const scheme = text(uri?.getScheme?.()).toLowerCase()
  const path = scheme === 'file' ? text(uri.getPath()) : await copyAndroidUri(uri, name)
  return { path, tempFilePath: path, name }
}

function chooseAndroidDocument() {
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const Intent = plus.android.importClass('android.content.Intent')
      const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
      intent.addCategory(Intent.CATEGORY_OPENABLE)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.setType('*/*')
      const requestCode = androidFileRequestCode++
      const previousHandler = main.onActivityResult
      main.onActivityResult = (code, resultCode, data) => {
        if (code !== requestCode) {
          if (typeof previousHandler === 'function') previousHandler(code, resultCode, data)
          return
        }
        main.onActivityResult = previousHandler
        if (resultCode !== -1 || !data) {
          const error = new Error('\u5df2\u53d6\u6d88\u9009\u62e9\u6587\u4ef6')
          error.cancelled = true
          reject(error)
          return
        }
        try {
          plus.android.importClass(data)
          const uri = data.getData()
          if (!uri) throw new Error('\u672a\u83b7\u53d6\u5230\u6587\u4ef6\u8def\u5f84')
          resolveAndroidUri(uri).then((file) => resolve({ tempFiles: [file] })).catch(reject)
        } catch (error) {
          reject(error)
        }
      }
      main.startActivityForResult(intent, requestCode)
    } catch (error) {
      reject(error)
    }
  })
}

// 对齐网页端 QualityDispatchDialog STAGE_ATTACHMENT_ACCEPT（品质分发各阶段附件）
export const QUALITY_STAGE_ATTACHMENT_EXTENSIONS = Object.freeze([
  'bmp', 'gif', 'jpg', 'jpeg', 'png',
  'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'pdf', 'txt', 'html', 'htm',
  'rar', 'zip', 'gz', 'bz2',
  'mp4', 'avi', 'rmvb'
])

export function messageFileExtensions(extensions = []) {
  return Array.from(new Set((Array.isArray(extensions) ? extensions : [])
    .map((item) => text(item).replace(/^\.+/, '').toLowerCase())
    .filter(Boolean)))
}

export function fileExtensionAllowed(fileName = '', extensions = []) {
  const allowed = messageFileExtensions(extensions)
  if (!allowed.length) return true
  const match = text(fileName).toLowerCase().match(/\.([a-z0-9]+)$/)
  return Boolean(match && allowed.includes(match[1]))
}

export function chooseFilesCompat({ count = 1, extensions = [], imageFallback = true } = {}) {
  if (isAndroidApp()) return chooseAndroidDocument()

  return new Promise((resolve, reject) => {
    const currentUni = runtimeUni()
    const options = {
      count: Math.max(1, Number(count) || 1),
      type: 'file',
      success: resolve,
      fail: reject,
    }
    if (typeof currentUni?.chooseMessageFile === 'function') {
      // 微信 extension 仅 type 为 file 时生效，取值不带点；部分客户端不严格执行，调用方仍需选择后校验
      const extension = messageFileExtensions(extensions)
      if (extension.length) options.extension = extension
      currentUni.chooseMessageFile(options)
      return
    }
    if (typeof currentUni?.chooseFile === 'function') {
      if (extensions.length) options.extension = extensions
      currentUni.chooseFile(options)
      return
    }
    if (imageFallback && typeof currentUni?.chooseImage === 'function') {
      currentUni.chooseImage({ count: options.count, success: resolve, fail: reject })
      return
    }
    reject(new Error('\u5f53\u524d\u8bbe\u5907\u4e0d\u652f\u6301\u6587\u4ef6\u9009\u62e9'))
  })
}

export function normalizeChosenFiles(result = {}) {
  const sources = result.tempFiles || result.tempFilePaths || []
  return sources
    .map((source) => {
      if (typeof source === 'string') {
        return { path: source, tempFilePath: source, name: fileNameFromPath(source) || 'attachment' }
      }
      const path = source?.path || source?.tempFilePath || source?.uri || ''
      return {
        ...source,
        path,
        tempFilePath: source?.tempFilePath || path,
        name: source?.name || source?.file?.name || fileNameFromPath(path) || 'attachment',
      }
    })
    .filter((file) => file.path)
}
