const DESIGN_UPLOAD_TABLE_EXTENSIONS = Object.freeze(['xls', 'xlsx', 'csv'])

export const DESIGN_UPLOAD_FILENAME_PATTERN = /^M\d{6}-P/i
export const DESIGN_UPLOAD_FILENAME_HINT = '需以 M + 6 位数字 + -P 开头，例如 M250238-P5料单.xlsx'

export function designUploadFileExtension(fileName = '') {
  const normalized = String(fileName || '').trim().split(/[?#]/)[0]
  return normalized.match(/\.([^.\\/]+)$/)?.[1]?.toLowerCase() || ''
}

export function designUploadFileValidationReason(sheetType = 'hardware', fileName = '') {
  const normalizedSheetType = String(sheetType || 'hardware').trim().toLowerCase()
  const extension = designUploadFileExtension(fileName)
  const normalizedFileName = String(fileName || '').trim()

  if (normalizedSheetType === 'mold_repair') {
    if (extension !== 'dxf') return 'extension'
    return ''
  }
  if (!DESIGN_UPLOAD_TABLE_EXTENSIONS.includes(extension)) return 'extension'
  if (normalizedSheetType === 'stock_prepare') return ''
  return DESIGN_UPLOAD_FILENAME_PATTERN.test(normalizedFileName) ? '' : 'filename'
}

export function isDesignUploadFileNameValid(sheetType = 'hardware', fileName = '') {
  return designUploadFileValidationReason(sheetType, fileName) === ''
}
