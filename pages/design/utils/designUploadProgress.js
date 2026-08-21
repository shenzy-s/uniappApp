export const DESIGN_UPLOAD_PROGRESS_STEPS = [
  '正在上传修改图纸',
  '正在识别变更图框',
  '正在拆分并匹配正式零件图',
  '正在生成候选图及审批'
]

const STAGE_STARTS = [0, 15, 45, 75]
const STAGE_TARGETS = [15, 45, 75, 97]
const STAGE_DURATIONS_SECONDS = [3, 12, 30, 75]
export const DESIGN_UPLOAD_COMPLETION_DISPLAY_MS = 480
const STORAGE_PREFIX = 'design:ai:upload-progress:'

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function eventSequence(item = {}) {
  const sequence = Number(item.seq ?? item.eventSeq ?? item.event_seq ?? item.sequence)
  return Number.isFinite(sequence) ? sequence : 0
}

function payloadWidgets(item = {}) {
  const payload = record(item.payload || item.data || item.result)
  const widgets = Array.isArray(item.widgets)
    ? item.widgets
    : Array.isArray(item.messageWidgets || item.message_widgets)
      ? (item.messageWidgets || item.message_widgets)
      : Array.isArray(payload.widgets)
        ? payload.widgets
        : []
  return widgets.filter((widget) => widget && typeof widget === 'object' && !Array.isArray(widget))
}

export function isMoldRepairResultWidget(widget = {}) {
  return firstText(widget.type, widget.widgetType, widget.widget_type) === 'procurement.design_mold_repair.report'
}

export function moldRepairResultWidgets(item = {}) {
  return payloadWidgets(item).filter(isMoldRepairResultWidget)
}

export function moldRepairResultWidgetId(widget = {}) {
  return firstText(widget.id, widget.widgetId, widget.widget_id)
}

export function moldRepairResultWidgetKey(widget = {}) {
  const id = moldRepairResultWidgetId(widget)
  if (id) return id
  try {
    return JSON.stringify(widget)
  } catch (error) {
    return ''
  }
}

export function isMoldRepairResultAfter(item = {}, afterSequence = 0) {
  return eventSequence(item) > Number(afterSequence || 0) && moldRepairResultWidgets(item).length > 0
}

export function hasMoldRepairResultAfter(items = [], afterSequence = 0) {
  return Array.isArray(items) && items.some((item) => isMoldRepairResultAfter(item, afterSequence))
}

export function moldRepairResultWidgetIdsAfter(items = [], afterSequence = 0) {
  if (!Array.isArray(items)) return []
  return Array.from(new Set(
    items
      .filter((item) => isMoldRepairResultAfter(item, afterSequence))
      .flatMap((item) => moldRepairResultWidgets(item).map(moldRepairResultWidgetId))
      .filter(Boolean)
  ))
}

export function holdMoldRepairResultsAfter(items = [], afterSequence, heldWidgetIds = []) {
  if (!Array.isArray(items) || afterSequence === null || afterSequence === undefined) return items
  const heldIds = new Set(heldWidgetIds)
  return items.filter((item) => {
    if (isMoldRepairResultAfter(item, afterSequence)) return false
    if (!heldIds.size) return true
    return !moldRepairResultWidgets(item).some((widget) => heldIds.has(moldRepairResultWidgetId(widget)))
  })
}

export function designUploadProgressFromElapsed(fileName, startedAt, now = Date.now()) {
  const elapsedSeconds = Math.max(0, now - Number(startedAt || now)) / 1000
  let remainingSeconds = elapsedSeconds
  let stepIndex = DESIGN_UPLOAD_PROGRESS_STEPS.length - 1
  let stepElapsedSeconds = 0
  for (let index = 0; index < DESIGN_UPLOAD_PROGRESS_STEPS.length; index += 1) {
    const duration = STAGE_DURATIONS_SECONDS[index]
    if (remainingSeconds <= duration || index === DESIGN_UPLOAD_PROGRESS_STEPS.length - 1) {
      stepIndex = index
      stepElapsedSeconds = remainingSeconds
      break
    }
    remainingSeconds -= duration
  }
  const ratio = Math.min(1, stepElapsedSeconds / Math.max(STAGE_DURATIONS_SECONDS[stepIndex], 0.25))
  const percent = Math.min(97, Math.max(0, STAGE_STARTS[stepIndex] + (STAGE_TARGETS[stepIndex] - STAGE_STARTS[stepIndex]) * ratio))
  return {
    fileName: firstText(fileName, '修改图纸'),
    percent,
    stepIndex,
    status: DESIGN_UPLOAD_PROGRESS_STEPS[stepIndex],
    state: 'running',
    startedAt: Number(startedAt || Date.now())
  }
}

export function designUploadProgressFinished(current = {}, state = 'completed', error = '') {
  return {
    ...current,
    percent: 100,
    stepIndex: DESIGN_UPLOAD_PROGRESS_STEPS.length - 1,
    status: state === 'completed' ? '处理完成' : '处理失败',
    state,
    ...(error ? { error } : {})
  }
}

function storageKey(sessionId) {
  return `${STORAGE_PREFIX}${String(sessionId || '')}`
}

export function writePendingDesignUploadProgress(sessionId, progress) {
  if (!sessionId || typeof uni === 'undefined' || typeof uni.setStorageSync !== 'function') return
  uni.setStorageSync(storageKey(sessionId), progress)
}

export function readPendingDesignUploadProgress(sessionId) {
  if (!sessionId || typeof uni === 'undefined' || typeof uni.getStorageSync !== 'function') return null
  try {
    let value = uni.getStorageSync(storageKey(sessionId))
    if (typeof value === 'string') value = JSON.parse(value)
    if (!value || !['running', 'completed', 'failed'].includes(value.state) || !firstText(value.fileName)) return null
    return value
  } catch (error) {
    return null
  }
}

export function clearPendingDesignUploadProgress(sessionId) {
  if (!sessionId || typeof uni === 'undefined' || typeof uni.removeStorageSync !== 'function') return
  uni.removeStorageSync(storageKey(sessionId))
}
