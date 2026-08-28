function text(value) {
  return value == null ? '' : String(value).trim()
}

function extensionOf(row = {}) {
  const explicit = text(row.extension).replace(/^\./, '').toLowerCase()
  if (explicit) return explicit
  const fileName = text(row.fileName || row.file_name || row.relativePath || row.relative_path)
  return fileName.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() || ''
}

function normalizedPath(row = {}) {
  return text(row.relativePath || row.relative_path || row.fileName || row.file_name).replace(/\\/g, '/')
}

function dedupeKey(row = {}, index = 0) {
  const path = normalizedPath(row)
  const extension = extensionOf(row)
  if (!path) return `row:${index}`
  if (!['png', 'dxf'].includes(extension)) return `file:${path.toLowerCase()}`
  return `drawing:${path.replace(/\.[^./]+$/, '').toLowerCase()}`
}

export function normalizeStandardHardwareRows(rows = []) {
  const result = []
  const indexes = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((row, index) => {
    if (!row || typeof row !== 'object') return
    const key = dedupeKey(row, index)
    if (!indexes.has(key)) {
      indexes.set(key, result.length)
      result.push(row)
      return
    }
    const existingIndex = indexes.get(key)
    if (extensionOf(row) === 'dxf' && extensionOf(result[existingIndex]) === 'png') {
      result[existingIndex] = row
    }
  })
  return result
}
