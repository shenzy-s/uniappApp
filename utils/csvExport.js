function text(value) {
  return value == null ? '' : String(value)
}

function csvCell(value) {
  const content = text(value).replace(/"/g, '""')
  return /[",\r\n]/.test(content) ? `"${content}"` : content
}

function safeFileName(value) {
  const name = text(value).trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 100)
  return name || `导出_${Date.now()}`
}

export function buildCsv(headers = [], rows = []) {
  const keys = headers.map((item) => item.key)
  const lines = [headers.map((item) => csvCell(item.label)).join(',')]
  rows.forEach((row) => lines.push(keys.map((key) => csvCell(row?.[key])).join(',')))
  return `\ufeff${lines.join('\r\n')}`
}

function platformCall(target, method, options) {
  return new Promise((resolve, reject) => target[method]({ ...options, success: resolve, fail: reject }))
}

export async function exportCsvFile({ fileName, headers, rows }, platform = uni, wechat = globalThis.wx) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('暂无可导出的数据')
  const finalName = `${safeFileName(fileName).replace(/\.csv$/i, '')}.csv`
  const content = buildCsv(headers, rows)

  if (typeof document !== 'undefined' && typeof URL !== 'undefined') {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = finalName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
    return { fileName: finalName, filePath: url }
  }

  const fileSystem = platform.getFileSystemManager?.() || wechat?.getFileSystemManager?.()
  const userDataPath = wechat?.env?.USER_DATA_PATH || platform.env?.USER_DATA_PATH
  if (!fileSystem || !userDataPath) throw new Error('当前环境无法生成导出文件')
  const filePath = `${userDataPath}/${Date.now()}_${finalName}`
  await platformCall(fileSystem, 'writeFile', { filePath, data: content, encoding: 'utf8' })

  const shareTarget = typeof platform.shareFileMessage === 'function' ? platform : wechat
  if (typeof shareTarget?.shareFileMessage === 'function') {
    await platformCall(shareTarget, 'shareFileMessage', { filePath, fileName: finalName })
  } else if (typeof platform.saveFile === 'function') {
    await platformCall(platform, 'saveFile', { tempFilePath: filePath })
  } else {
    throw new Error('文件已生成，但当前微信版本不支持分享文件')
  }
  return { fileName: finalName, filePath }
}
