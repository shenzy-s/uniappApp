const ANDROID_FILE_REQUEST_CODE = 8138

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function runtimeUni() {
  return typeof uni !== 'undefined' ? uni : null
}

export function isAndroidApp() {
  const currentUni = runtimeUni()
  const info = currentUni?.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined' && !!plus.android
}

function readErrorValue(error, key) {
  try {
    const value = error?.[key]
    return typeof value === 'function' ? value.call(error) : value
  } catch (readError) {
    return ''
  }
}

export function chooseErrorMessage(error) {
  const values = [
    readErrorValue(error, 'errMsg'),
    readErrorValue(error, 'message'),
    readErrorValue(error, 'getMessage'),
    readErrorValue(error, 'getLocalizedMessage'),
    readErrorValue(error, 'toString'),
    error,
  ]
  for (const value of values) {
    const message = trimText(value)
    if (!message || /cancel/i.test(message) || message.includes('\u53d6\u6d88')) continue
    // Some Android Java proxies expose only the first character through `message`.
    if (/^[a-z]$/i.test(message)) continue
    return message
  }
  return ''
}

function chooseAndroidFile() {
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const Intent = plus.android.importClass('android.content.Intent')
      const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
      intent.addCategory(Intent.CATEGORY_OPENABLE)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.setType('*/*')
      main.onActivityResult = (requestCode, resultCode, data) => {
        if (requestCode !== ANDROID_FILE_REQUEST_CODE) return
        try {
          if (resultCode !== -1 || !data) {
            const cancellation = new Error('\u5df2\u53d6\u6d88\u9009\u62e9\u6587\u4ef6')
            cancellation.cancelled = true
            reject(cancellation)
            return
          }
          plus.android.importClass(data)
          const uri = data.getData()
          if (!uri) {
            reject(new Error('\u672a\u83b7\u53d6\u5230\u6587\u4ef6\u8def\u5f84'))
            return
          }
          plus.android.importClass(uri)
          resolveAndroidUri(uri).then(resolve).catch(reject)
        } catch (error) {
          reject(error)
        }
      }
      main.startActivityForResult(intent, ANDROID_FILE_REQUEST_CODE)
    } catch (error) {
      reject(error)
    }
  })
}

function androidUriDisplayName(uri) {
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
      if (index >= 0 && cursor.moveToFirst()) return trimText(cursor.getString(index))
    } finally {
      cursor.close()
    }
  } catch (error) {
    return ''
  }
  return ''
}

function normalizeAndroidFileName(uri) {
  const displayName = androidUriDisplayName(uri)
  if (displayName) return displayName
  const raw = trimText(uri?.getLastPathSegment?.() || uri)
  const lastPart = raw.split('/').pop() || raw
  try {
    return decodeURIComponent(lastPart) || '\u8bbe\u8ba1\u4e0a\u4f20\u6587\u4ef6'
  } catch (error) {
    return lastPart || '\u8bbe\u8ba1\u4e0a\u4f20\u6587\u4ef6'
  }
}

function sanitizeCacheFileName(fileName) {
  return trimText(fileName || `design-upload-${Date.now()}`)
    .replace(/\//g, '_')
    .replace(/\\/g, '_')
    .replace(/:/g, '_')
}

function copyAndroidUriToCache(uri, fileName) {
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
      if (!inputStream) {
        reject(new Error('\u65e0\u6cd5\u8bfb\u53d6\u6240\u9009\u6587\u4ef6'))
        return
      }
      plus.android.importClass(inputStream)
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const outFile = new File(main.getCacheDir(), `${Date.now()}_${sanitizeCacheFileName(fileName)}`)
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
        // Android 9 DocumentsUI can report zero even when the URI contains data.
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
  const fileName = normalizeAndroidFileName(uri)
  const scheme = trimText(uri?.getScheme?.()).toLowerCase()
  if (scheme === 'file') {
    return { tempFiles: [{ path: uri.getPath(), name: fileName }] }
  }
  const cachedPath = await copyAndroidUriToCache(uri, fileName)
  return { tempFiles: [{ path: cachedPath, name: fileName }] }
}

// 微信 chooseMessageFile 的 extension 仅在 type 为 file 时生效，取值不带点（如 'xlsx'）；
// uni.chooseFile（H5/App）沿用调用方传入的 '.xlsx' 写法。
export function messageFileExtensions(extensions = []) {
  return Array.from(new Set((Array.isArray(extensions) ? extensions : [])
    .map((item) => trimText(item).replace(/^\.+/, '').toLowerCase())
    .filter(Boolean)))
}

export function chooseFileCompat({ extensions = [] } = {}) {
  return new Promise((resolve, reject) => {
    if (isAndroidApp()) {
      chooseAndroidFile().then(resolve).catch(reject)
      return
    }

    const currentUni = runtimeUni()
    const useMessageFilePicker = typeof currentUni?.chooseMessageFile === 'function'
    const choose = useMessageFilePicker ? currentUni.chooseMessageFile : currentUni?.chooseFile
    if (!choose) {
      reject(new Error('\u5f53\u524d\u5e73\u53f0\u4e0d\u652f\u6301\u9009\u62e9\u6587\u4ef6'))
      return
    }

    const options = {
      count: 1,
      type: 'file',
      success: resolve,
      fail: (error) => {
        // Some Android runtimes expose a picker API but fail at invocation.
        if (isAndroidApp()) {
          chooseAndroidFile().then(resolve).catch(reject)
          return
        }
        reject(error)
      },
    }
    // 部分微信客户端不严格执行 extension 过滤，调用方仍需在选择后校验文件名。
    const extension = useMessageFilePicker ? messageFileExtensions(extensions) : extensions
    if (extension.length) options.extension = extension
    choose(options)
  })
}

function fileNameFromPath(path) {
  return trimText(path).replace(/\\/g, '/').split('/').pop() || ''
}

export function normalizeChosenFile(result = {}) {
  const file = result.tempFiles?.[0] || result.tempFilePaths?.[0]
  if (typeof file === 'string') {
    return { path: file, name: fileNameFromPath(file) || '\u8bbe\u8ba1\u4e0a\u4f20\u6587\u4ef6' }
  }
  return {
    path: file?.path || file?.tempFilePath || '',
    name: file?.name || file?.file?.name || fileNameFromPath(file?.path) || fileNameFromPath(file?.tempFilePath) || '\u8bbe\u8ba1\u4e0a\u4f20\u6587\u4ef6',
  }
}
