import { BASE_URL } from './constants/app'
import { formatDate } from './utils/index'

export const REPORT_TYPES = [
  { value: 'start', label: '开工' },
  { value: 'progress', label: '进度更新' },
  { value: 'pause', label: '暂停' },
  { value: 'complete', label: '完工' }
]

// 业务类型：新模 / 修模改模（与后端 mold_business_type 取值一致）
export const BUSINESS_TYPES = [
  { value: 'new_mold', label: '新模' },
  { value: 'repair_modify', label: '修模改模' },
  { value: 'urgent_order', label: '紧急工单' }
]

export function businessTypeLabel(value) {
  const current = trimText(value).toLowerCase()
  return BUSINESS_TYPES.find((item) => item.value === current)?.label || ''
}

const STORAGE_SELECTED_ORDER = 'work_report_selected_order'
const STORAGE_SELECTED_REPORT = 'work_report_selected_report'

export function trimText(value) { return value == null ? '' : String(value).trim() }
export function hasText(value) { return trimText(value).length > 0 }
export function displayText(value, fallback = '-') { return hasText(value) ? trimText(value) : fallback }
export function normalizeNumber(value, fallback = 0) { const next = Number(value); return Number.isFinite(next) ? next : fallback }
export function parseOptionalNumber(value) { const text = trimText(value); if (!text) return null; const next = Number(text); return Number.isFinite(next) ? next : null }
export function normalizeDateTimeText(value) { const text = trimText(value); return text ? text.replace('T', ' ') : '' }
export function parseDateText(value) { const text = normalizeDateTimeText(value); if (!text) return null; const ts = Date.parse(text.replace(' ', 'T')); return Number.isNaN(ts) ? null : ts }
export function formatDateTime(value) { const ts = parseDateText(value); return ts == null ? displayText(value) : formatDate(ts, 'YYYY-MM-DD HH:mm:ss') }
export function formatHours(value) { return value == null || value === '' || Number.isNaN(Number(value)) ? '-' : `${Number(value).toFixed(1)}h` }
export function formatPercent(value) { return value == null || value === '' || Number.isNaN(Number(value)) ? '-' : `${Math.round(Number(value))}%` }
export function clampProgress(value, reportType) { const n = normalizeNumber(value, 0); if (reportType === 'complete') return 100; if (reportType === 'start') return 0; if (reportType === 'pause') return Math.max(0, Math.min(99, Math.round(n))); return Math.max(0, Math.min(100, Math.round(n))) }
export function reportTypeLabel(value) { return REPORT_TYPES.find((item) => item.value === trimText(value).toLowerCase())?.label || '报工' }
export function reportTypeClass(value) { const current = trimText(value).toLowerCase(); if (current === 'complete') return 'tag tag-success'; if (current === 'progress') return 'tag tag-warning'; if (current === 'start') return 'tag tag-primary'; return 'tag tag-muted' }
export function operationStatusLabel(value) { const current = trimText(value).toLowerCase(); return { scheduled: '已排未开工', approved: '已批准', confirmed: '执行中', running: '执行中', in_progress: '执行中', paused: '暂停中', pending_quality: '待质检', completed: '已完成', closed: '已关闭', canceled: '已取消', cancelled: '已取消', pending: '待处理' }[current] || '-' }
export function operationStatusClass(value) { const current = trimText(value).toLowerCase(); if (['confirmed', 'running', 'in_progress'].includes(current)) return 'tag tag-success'; if (current === 'paused') return 'tag tag-warning'; if (['completed', 'closed', 'pending_quality'].includes(current)) return 'tag tag-primary'; return 'tag tag-muted' }
export function scheduleStatusLabel(value) { const current = trimText(value).toLowerCase(); return { proposed: '待排', approved: '已批准', confirmed: '已确认', completed: '已完成', closed: '已关闭' }[current] || '-' }
export function extractDatePart(value) { const text = normalizeDateTimeText(value); return text ? text.slice(0, 10) : '' }
export function extractTimePart(value) { const text = normalizeDateTimeText(value); return text ? text.slice(11, 16) : '' }
export function getDateValue(value) { return extractDatePart(value) || formatDate(Date.now(), 'YYYY-MM-DD') }
export function getTimeValue(value) { return extractTimePart(value) || formatDate(Date.now(), 'HH:mm') }
export function composeDateTime(dateText, timeText) { if (!dateText && !timeText) return ''; return `${dateText || formatDate(Date.now(), 'YYYY-MM-DD')} ${timeText || '00:00'}:00` }
export function extractPickerValue(event) { return trimText(event?.detail?.value) }
export function orderKey(item, index) { return hasText(item?.reference) ? item.reference : String(index) }
export function reportKey(item, index) { return item?.id != null ? String(item.id) : `${item.orderRef}-${index}` }

export function createDefaultForm(operator = '') {
  return {
    reportType: 'progress',
    orderRef: '',
    workOrderNo: '',
    operationName: '',
    moldCode: '',
    partCode: '',
    processName: '',
    // 业务类型：new_mold=新模 / repair_modify=修模改模，空=未选择。
    // 有正式工单或已上传核算清单时由后端 scan-context 自动匹配并锁定；
    // 仅设计拆图（drawing）阶段允许手动选择。
    businessType: 'new_mold',
    operationplanStatus: '',
    operationStatus: '',
    actualStart: '',
    reportedProgress: 0,
    latestReportType: '',
    autoReportPending: false,
    autoReportHint: '',
    autoReportDevice: '',
    isOutsourced: false,
    scheduledResource: '',
    resource: '',
    operator,
    planHours: '',
    quantity: '',
    quantityCompleted: '',
    startTime: '',
    endTime: '',
    progress: 0,
    delayStartTime: '',
    delayEndTime: '',
    estimatedCompletion: '',
    actualHours: '',
    remark: '',
    imageUrls: '',
    images: []
  }
}

function buildFileUrl(path) {
  const text = trimText(path)
  if (!text) return ''
  if (/^(https?:)?\/\//i.test(text)) return text
  const base = String(BASE_URL || '').replace(/\/$/, '')
  return `${base}${text.startsWith('/') ? '' : '/'}${text}`
}

export function parseImageUrls(value) {
  const text = trimText(value)
  if (!text) return []
  return text.split(',').map((item) => trimText(item)).filter(Boolean).map((item) => ({ path: item, url: buildFileUrl(item) }))
}

export function normalizeOrderRow(row) {
  return {
    reference: trimText(row.reference),
    workOrderNo: trimText(row.workOrderNo ?? row.gongdan_id ?? row.order_no),
    operationName: trimText(row.operationName ?? row.operation_name),
    moldCode: trimText(row.moldCode ?? row.mold_code),
    partCode: trimText(row.partCode ?? row.part_code),
    processName: trimText(row.processName ?? row.process_name),
    operationplanStatus: trimText(row.operationplanStatus ?? row.operationplan_status),
    operationStatus: trimText(row.operationStatus ?? row.operation_status),
    actualStart: normalizeDateTimeText(row.actualStart ?? row.actual_start),
    reportedProgress: normalizeNumber(row.reportedProgress ?? row.reported_progress, 0),
    latestReportType: trimText(row.latestReportType ?? row.latest_report_type),
    autoReportPending: Boolean(row.autoReportPending ?? row.auto_report_pending),
    autoReportHint: trimText(row.autoReportHint ?? row.auto_report_hint),
    autoReportDevice: trimText(row.autoReportDevice ?? row.auto_report_device),
    isOutsourced: Boolean(row.isOutsourced ?? row.is_outsourced),
    scheduledResource: trimText(row.scheduledResource ?? row.scheduled_resource),
    planHours: row.planHours ?? row.plan_hours ?? '',
    quantity: row.quantity ?? '',
    quantityCompleted: row.quantityCompleted ?? row.quantity_completed ?? '',
    startTime: normalizeDateTimeText(row.startTime ?? row.start_time),
    endTime: normalizeDateTimeText(row.endTime ?? row.end_time),
    progress: normalizeNumber(row.progress, 0)
  }
}

export function normalizeReportRow(row) {
  const imageUrls = trimText(row.imageUrls ?? row.image_urls)
  return {
    id: row.id,
    reportType: trimText(row.reportType ?? row.report_type).toLowerCase(),
    orderRef: trimText(row.orderRef ?? row.order_ref),
    operationName: trimText(row.operationName ?? row.operation_name),
    partCode: trimText(row.partCode ?? row.part_code),
    processName: trimText(row.processName ?? row.process_name),
    operationplanStatus: trimText(row.operationplanStatus ?? row.operationplan_status),
    operationStatus: trimText(row.operationStatus ?? row.operation_status),
    scheduledResource: trimText(row.scheduledResource ?? row.scheduled_resource),
    resource: trimText(row.resource),
    operator: trimText(row.operator),
    planHours: row.planHours ?? row.plan_hours ?? '',
    quantity: row.quantity ?? '',
    quantityCompleted: row.quantityCompleted ?? row.quantity_completed ?? '',
    startTime: normalizeDateTimeText(row.startTime ?? row.start_time),
    endTime: normalizeDateTimeText(row.endTime ?? row.end_time),
    progress: normalizeNumber(row.progress, 0),
    delayStartTime: normalizeDateTimeText(row.delayStartTime ?? row.delay_start_time),
    delayEndTime: normalizeDateTimeText(row.delayEndTime ?? row.delay_end_time),
    estimatedCompletion: normalizeDateTimeText(row.estimatedCompletion ?? row.estimated_completion),
    actualHours: row.actualHours ?? row.actual_hours ?? '',
    setupHours: row.setupHours ?? row.setup_hours ?? '',
    remark: trimText(row.remark),
    reportTime: normalizeDateTimeText(row.reportTime ?? row.report_time ?? row.createdAt ?? row.created_at),
    imageUrls,
    images: parseImageUrls(imageUrls)
  }
}

export function saveSelectedOrder(payload) {
  uni.setStorageSync(STORAGE_SELECTED_ORDER, payload || {})
}

export function getSelectedOrder() {
  return uni.getStorageSync(STORAGE_SELECTED_ORDER) || null
}

export function clearSelectedOrder() {
  uni.removeStorageSync(STORAGE_SELECTED_ORDER)
}

export function saveSelectedReport(payload) {
  uni.setStorageSync(STORAGE_SELECTED_REPORT, payload || {})
}

export function getSelectedReport() {
  return uni.getStorageSync(STORAGE_SELECTED_REPORT) || null
}
