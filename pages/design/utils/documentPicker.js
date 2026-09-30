import { messageFileExtensions } from './androidFilePicker'

let androidPickerRequestCode = 8241

function text(value) {
  return value == null ? '' : String(value).trim()
}

function isAndroidApp() {
  const info = uni.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined' && Boolean(plus.android)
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
  } catch (_) {
    return ''
  }
  return ''
}

function androidFileName(uri) {
  const displayName = androidDisplayName(uri)
  if (displayName) return displayName
  const raw = text(uri?.getLastPathSegment?.() || uri)
  try {
    return decodeURIComponent(raw.split('/').pop() || raw) || '设计上传文件'
  } catch (_) {
    return raw.split('/').pop() || '设计上传文件'
  }
}

function safeCacheName(fileName) {
  return text(fileName || `design-upload-${Date.now()}`).replace(/[\\/:*?"<>|]+/g, '_')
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
      if (!inputStream) throw new Error('无法读取所选文件')
      // Native API return values must be imported before NJS can reliably
      // resolve their instance methods and overloaded Java parameters.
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
        let copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        while (copied > 0) {
          position += copied
          copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        }
      } catch (_) {
        let value = inputStream.read()
        while (value !== -1) {
          outputStream.write(value)
          value = inputStream.read()
        }
      }
      outputStream.flush()
      resolve(outFile.getAbsolutePath())
    } catch (error) {
      const detail = text(error?.message || error)
      reject(new Error(detail && detail.toLowerCase() !== 'inputstream' ? `读取所选文件失败：${detail}` : '读取所选文件失败，请重新选择文件'))
    } finally {
      try { inputChannel?.close?.() } catch (_) {}
      try { outputChannel?.close?.() } catch (_) {}
      try { inputStream?.close?.() } catch (_) {}
      try { outputStream?.close?.() } catch (_) {}
    }
  })
}

async function resolveAndroidUri(uri) {
  const name = androidFileName(uri)
  const scheme = text(uri?.getScheme?.()).toLowerCase()
  const path = scheme === 'file' ? text(uri.getPath()) : await copyAndroidUri(uri, name)
  return { name, path, tempFilePath: path }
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
      const requestCode = androidPickerRequestCode++
      const previousHandler = main.onActivityResult
      main.onActivityResult = (code, resultCode, data) => {
        if (code !== requestCode) {
          if (typeof previousHandler === 'function') previousHandler(code, resultCode, data)
          return
        }
        main.onActivityResult = previousHandler
        if (resultCode !== -1 || !data) {
          reject(new Error('cancel'))
          return
        }
        try {
          plus.android.importClass(data)
          const uri = data.getData()
          if (!uri) throw new Error('未获取到文件路径')
          resolveAndroidUri(uri).then(resolve).catch(reject)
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

function chooseWithUni(options) {
  return new Promise((resolve, reject) => {
    // Keep the WeChat picker first: changing this branch would break real-device
    // message-file selection in the mini program.
    if (typeof uni.chooseMessageFile === 'function') {
      const extension = messageFileExtensions(options.extensions)
      uni.chooseMessageFile({ count: 1, type: 'file', ...(extension.length ? { extension } : {}), success: resolve, fail: reject })
      return
    }
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile({ count: 1, type: 'all', extension: options.extensions, success: resolve, fail: reject })
      return
    }
    reject(new Error('当前端不支持选择文件'))
  })
}

function normalizeUniFile(result = {}) {
  const source = result.tempFiles?.[0] || result.tempFilePaths?.[0]
  if (typeof source === 'string') {
    return { name: source.split(/[\\/]/).pop() || '设计上传文件', path: source, tempFilePath: source }
  }
  const path = source?.path || source?.tempFilePath || ''
  return {
    ...source,
    name: source?.name || source?.file?.name || path.split(/[\\/]/).pop() || '设计上传文件',
    path,
    tempFilePath: source?.tempFilePath || path,
  }
}

export async function chooseDesignDocument(options = {}) {
  if (isAndroidApp()) return chooseAndroidDocument()
  return normalizeUniFile(await chooseWithUni(options))
}

export function isFilePickerCancel(error) {
  const message = text(error?.errMsg || error?.message || error).toLowerCase()
  return message.includes('cancel') || message.includes('取消')
}
