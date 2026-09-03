const ISSUE_GROUP_DEFINITIONS = [
  { key: 'drawing-anomaly', title: '图纸异常', hint: '异常项已跳过，其余图纸继续处理' },
  { key: 'automatic', title: '自动修正', hint: '已自动完成' },
  { key: 'drawing', title: '双击图纸修正', hint: '双击提示可按图纸回填' },
  { key: 'other', title: '其他提示', hint: '请核对后继续' },
]

function textValue(value) {
  if (value === undefined || value === null) return ''
  if (typeof value === 'object') {
    if (Array.isArray(value)) return value.map(textValue).filter(Boolean).join('；')
    for (const key of ['message', 'text', 'content', 'detail', 'label', 'reason', 'error', 'warning']) {
      const nested = textValue(value[key])
      if (nested) return nested
    }
    try {
      return JSON.stringify(value)
    } catch (error) {
      return ''
    }
  }
  return String(value)
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeDesignUploadMessage(value) {
  return textValue(value)
}

export function normalizeDesignUploadMessages(value) {
  if (!Array.isArray(value)) {
    const message = normalizeDesignUploadMessage(value)
    return message ? [message] : []
  }
  return value.map(normalizeDesignUploadMessage).filter(Boolean)
}

export function uniqueDesignUploadMessages(...values) {
  return Array.from(new Set(values.flatMap(normalizeDesignUploadMessages)))
}

export function isDesignUploadDrawingAnomalyMessage(message) {
  const text = normalizeDesignUploadMessage(message)
  return /图纸异常|异常图纸|无法(?:正常)?编码的线型|线型.{0,12}(?:异常|跳过)|子图.{0,16}(?:导出|处理)失败/.test(text)
}

function designUploadMessageRowExists(message, rows = []) {
  const match = normalizeDesignUploadMessage(message).match(/^第\s*(\d+)\s*行/)
  if (!match || !Array.isArray(rows)) return false
  const rowNumber = Number(match[1])
  return rows.some((row, index) => Number(row?.rowIndex ?? row?.row_index ?? index + 1) === rowNumber)
}

function fallbackDrawingCorrectionMessage(message) {
  const text = normalizeDesignUploadMessage(message)
  return /双击(?:提示)?(?:按)?图纸修正|按图纸修正|与图纸不一致|图纸.*(?:尺寸|料型|数量)|(?:尺寸|料型|数量).*图纸/.test(text)
}

export function designUploadIssueGroup(message, rows = [], sheetType = 'steel', options = {}) {
  const text = normalizeDesignUploadMessage(message)
  if (isDesignUploadDrawingAnomalyMessage(text)) return 'drawing-anomaly'
  const correctionMatcher = options.isDrawingCorrectionMessage
  if (typeof correctionMatcher === 'function') {
    if (correctionMatcher(text, rows, sheetType)
      || (fallbackDrawingCorrectionMessage(text) && designUploadMessageRowExists(text, rows))) return 'drawing'
  } else if (fallbackDrawingCorrectionMessage(text)) {
    return 'drawing'
  }
  if (/自动修正/.test(text)) return 'automatic'
  return 'other'
}

function isResolvedDrawingMessage(message, rows, sheetType, options) {
  if (typeof options.isDrawingCorrectionMessage !== 'function') return false
  const text = normalizeDesignUploadMessage(message)
  if (!designUploadMessageRowExists(text, rows)) return false
  if (!fallbackDrawingCorrectionMessage(text) && !options.isDrawingCorrectionMessage(text, rows, sheetType)) return false
  return !options.isDrawingCorrectionMessage(text, rows, sheetType)
}

export function buildDesignUploadIssueGroups({
  errors = [],
  missingItems = [],
  warnings = [],
  rows = [],
  sheetType = 'steel',
  editable = true,
  issuePreviewLimit = 3,
  expanded = false,
  isDrawingCorrectionMessage,
} = {}) {
  const options = { isDrawingCorrectionMessage }
  const messages = uniqueDesignUploadMessages(errors, missingItems, warnings)
    .filter((message) => !isResolvedDrawingMessage(message, rows, sheetType, options))
  return ISSUE_GROUP_DEFINITIONS.map((definition) => {
    const items = messages.filter((message) => designUploadIssueGroup(message, rows, sheetType, options) === definition.key)
    return {
      ...definition,
      hint: definition.key === 'drawing' && !editable ? '请按图纸核对' : definition.hint,
      items,
      visibleItems: expanded ? items : items.slice(0, issuePreviewLimit),
    }
  }).filter((group) => group.items.length)
}

export function designUploadIssueCount(groups = []) {
  return groups.reduce((total, group) => total + group.items.length, 0)
}

export function designUploadHiddenIssueCount(groups = [], issuePreviewLimit = 3) {
  return groups.reduce((total, group) => total + Math.max(0, group.items.length - issuePreviewLimit), 0)
}

export function normalizeDesignUploadAssistantContent(content) {
  const source = normalizeDesignUploadMessage(content)
  const parsedMatch = source.match(/^(设计文件\s+.+?\s+已解析完成)，识别\s+\d+\s+条明细，请确认后导入生成采购申请。$/)
  if (parsedMatch) return normalizeGeneratedUploadFilenames(`${parsedMatch[1]}，可提交设计审批。`)

  const duplicateMatch = source.match(/^(设计文件\s+.+?)\s+已解析，但存在\s+\d+\s+个异常：duplicate upload:\s*([A-Za-z0-9_.-]+)。请修正后再上传。$/i)
  if (duplicateMatch) return normalizeGeneratedUploadFilenames(`${duplicateMatch[1]} 检测到重复上传。\n已存在采购申请：${duplicateMatch[2]}，请勿重复提交。`)

  const importedMatch = source.match(/^已生成采购申请，requestId：[^，。]+，requestNo：([^。]+)。.*$/)
  if (importedMatch) return normalizeGeneratedUploadFilenames(`设计上传申请已发起：${importedMatch[1]}。`)

  return normalizeGeneratedUploadFilenames(source.replace(
    /(检测到同类型、同模号且明细相同的重复上传)[，。]\s*(?=已存在)/,
    '$1。\n'
  ))
}

function normalizeGeneratedUploadFilenames(content) {
  const generatedFileNamePattern = /\b(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([^\s，。]+?\.(?:xlsx|xls|csv))\b/gi
  return content.replace(generatedFileNamePattern, '$1')
}

export function designUploadUploadFeedback({
  fileName = '',
  rowCount = 0,
  groups = [],
  processing = false,
} = {}) {
  const name = normalizeDesignUploadMessage(fileName) || '文件'
  if (processing) return `${name}已解析，图纸匹配与归档正在后台处理，完成后会自动更新。`
  const issueCount = designUploadIssueCount(groups)
  if (issueCount) return `${name}已解析 ${rowCount} 条明细，发现 ${issueCount} 条提示，请按分类核对后继续。`
  return `${name}已解析 ${rowCount} 条明细，可提交设计审批。`
}
