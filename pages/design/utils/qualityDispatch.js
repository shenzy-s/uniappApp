const QUALITY_ROLE_KEYS = new Set(['quality_user', 'quality', 'qc', 'qc_user', 'inspector', 'entrust_quality_user', 'admin'])

export const QUALITY_DISPATCH_STAGE_OPTIONS = Object.freeze([
  { label: '全部节点', value: '' },
  { label: '品质分发', value: 'quality' },
  { label: '采购处理', value: 'procurement' },
  { label: '供应商处理', value: 'supplier' },
  { label: '归档', value: 'archive' }
])

export const QUALITY_DISPATCH_STATUS_OPTIONS = Object.freeze([
  { label: '全部状态', value: '' },
  { label: '待处理', value: 'pending_dispatch' },
  { label: '处理中', value: 'processing' },
  { label: '已归档', value: 'archived' }
])

function text(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const result = String(value).trim()
    if (result) return result
  }
  return ''
}

function numericId(value) {
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : 0
}

function booleanValue(value) {
  if (typeof value === 'boolean') return value
  const valueText = text(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(valueText)) return true
  if (['false', '0', 'no', 'n'].includes(valueText)) return false
  return null
}

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function structuredRows(value, depth = 0) {
  if (depth > 4 || value === undefined || value === null) return []
  if (Array.isArray(value)) return value
  if (typeof value === 'string') {
    const raw = value.trim()
    if (!raw) return []
    try {
      return structuredRows(JSON.parse(raw), depth + 1)
    } catch (error) {
      return []
    }
  }
  if (!isRecord(value)) return []
  if (['stage', 'currentNode', 'current_node', 'eventName', 'event_name', 'eventTime', 'event_time', 'createdAt', 'created_at'].some((key) => key in value)) {
    return [value]
  }
  for (const key of ['rows', 'items', 'events', 'list', 'data']) {
    const rows = structuredRows(value[key], depth + 1)
    if (rows.length) return rows
  }
  return []
}

export function qualityDispatchStage(item = {}) {
  return text(item.stage, item.currentNode, item.current_node, item.workflowStage, item.workflow_stage, item.status).toLowerCase()
}

export function qualityDispatchProcessStatus(item = {}) {
  const status = text(item.processStatus, item.process_status).toLowerCase()
  if (['pending_dispatch', '待处理', '待分发'].includes(status)) return 'pending_dispatch'
  if (['processing', '处理中', '跟进中'].includes(status)) return 'processing'
  if (['archived', '已归档', '已处理归档', '已关闭', 'archive', 'closed'].includes(status)) return 'archived'
  const stage = qualityDispatchStage(item)
  if (['archive', 'closed', 'archived'].includes(stage)) return 'archived'
  if (stage === 'pending_quality_dispatch') return 'pending_dispatch'
  return 'processing'
}

export function qualityDispatchStatusLabel(item = {}) {
  return {
    pending_dispatch: '待处理',
    processing: '处理中',
    archived: '已归档'
  }[qualityDispatchProcessStatus(item)]
}

export function qualityDispatchStageFilterValue(item = {}) {
  const stage = qualityDispatchStage(item)
  if (['quality', 'pending_quality_dispatch'].includes(stage)) return 'quality'
  if (['procurement', 'pending_procurement_review', 'pending_supplier_collaboration', 'pending_buyer_confirmation', 'pending_procurement_archive'].includes(stage)) return 'procurement'
  if (['pending_supplier_reply', 'pending_supplier_ack'].includes(stage)) return 'supplier'
  if (['supplier'].includes(stage)) return 'supplier'
  if (['pending_reporter_confirm', 'pending_quality_archive', 'archive', 'closed', 'archived'].includes(stage)) return 'archive'
  return 'procurement'
}

export function qualityDispatchWorkflowEventList(item = {}) {
  for (const key of ['workflowEvents', 'workflow_events', 'events', 'workflowHistory', 'workflow_history', 'processEvents', 'process_events']) {
    const rows = structuredRows(item?.[key]).filter(isRecord)
    if (rows.length) return rows
  }
  return []
}

export function qualityDispatchEventList(item = {}) {
  return qualityDispatchWorkflowEventList(item)
}

function attachmentRows(value, depth = 0) {
  if (depth > 4 || value === undefined || value === null) return []
  if (Array.isArray(value)) return value.flatMap((item) => attachmentRows(item, depth + 1))
  if (isRecord(value)) {
    const url = text(
      value.url,
      value.fileUrl,
      value.file_url,
      value.path,
      value.filePath,
      value.file_path,
      value.fileName,
      value.file_name,
      value.resource,
      value.attachmentUrl,
      value.attachment_url
    )
    if (url) return [{
      name: text(value.name, value.fileName, value.file_name, value.originalFilename, value.original_filename),
      url
    }]
    return ['attachments', 'files', 'items', 'list', 'data'].flatMap((key) => attachmentRows(value[key], depth + 1))
  }
  const raw = text(value)
  if (!raw || raw === '[object Object]') return []
  if (raw.startsWith('{') || raw.startsWith('[')) {
    try {
      return attachmentRows(JSON.parse(raw), depth + 1)
    } catch (error) {
      // Fall through for legacy comma-separated paths.
    }
  }
  return raw.split(',').map((url) => ({ name: '', url: url.trim() })).filter((item) => item.url)
}

export function qualityDispatchAttachmentList(value) {
  const seen = new Set()
  return attachmentRows(value).filter((item) => {
    if (!item.url || seen.has(item.url)) return false
    seen.add(item.url)
    const fallbackName = item.url.split(/[?#]/, 1)[0].replace(/\\/g, '/').split('/').pop() || '附件'
    item.name = item.name || fallbackName
    return true
  })
}

export function qualityDispatchEventStage(event = {}) {
  const stage = text(event.stage, event.currentNode, event.current_node, event.workflowStage, event.workflow_stage, event.nodeCode, event.node_code).toLowerCase()
  if (['pending_quality_dispatch', 'quality_dispatch'].includes(stage)) return 'quality'
  if (['pending_supplier_reply', 'pending_supplier_ack', 'supplier_collaboration', 'supplier'].includes(stage)) return 'supplier'
  if (['pending_reporter_confirm', 'pending_quality_archive', 'pending_procurement_archive', 'archive', 'closed', 'archived'].includes(stage)) return 'archive'
  if (['pending_solution', 'pending_parallel_processing', 'pending_procurement_review', 'pending_supplier_collaboration', 'pending_buyer_confirmation', 'procurement'].includes(stage)) return 'procurement'
  return stage
}

export function qualityDispatchEventName(event = {}) {
  return text(event.eventName, event.event_name, event.actionName, event.action_name, event.name, event.title, event.statusLabel, event.status_label)
}

export function qualityDispatchEventTime(event = {}) {
  return text(event.eventTime, event.event_time, event.eventAt, event.event_at, event.occurredAt, event.occurred_at, event.timestamp, event.time, event.createdAt, event.created_at, event.updatedAt, event.updated_at)
}

export function qualityDispatchEventOperator(event = {}) {
  return text(event.operatorName, event.operator_name, event.handlerName, event.handler_name, event.processedByName, event.processed_by_name, event.userName, event.user_name, event.approverName, event.approver_name)
}

export function qualityDispatchEventDueTime(event = {}) {
  return text(event.dueTime, event.due_time, event.planDeadline, event.plan_deadline, event.deadline, event.expiresAt, event.expires_at)
}

export function qualityDispatchReportedAt(item = {}) {
  return text(item.reportedAt, item.reported_at, item.createdAt, item.created_at, item.updatedAt, item.updated_at)
}

export function qualityDispatchMonth(item = {}) {
  const value = qualityDispatchReportedAt(item)
  const direct = value.match(/^(\d{4})[-/](\d{1,2})/)
  if (direct) return `${direct[1]}-${String(direct[2]).padStart(2, '0')}`
  const timestamp = Date.parse(value)
  if (!Number.isFinite(timestamp)) return ''
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function qualityDispatchMoldNo(item = {}) {
  return text(item.moldNo, item.mold_no, item.moldDisplay, item.mold_display)
}

export function qualityDispatchDepartmentValues(item = {}) {
  return [
    item.dispatchDeptLabel,
    item.dispatch_dept_label,
    item.dispatchDeptKey,
    item.dispatch_dept_key,
    item.responsibleDeptName,
    item.responsible_dept_name
  ]
    .flatMap((value) => text(value).split(/[、,，/]/))
    .map((value) => value.trim())
    .map((value) => ['采购', '采购部门'].includes(value) ? '采购部' : value)
    .filter(Boolean)
}

export function qualityDispatchFilterOptions(rows = []) {
  const months = [...new Set(rows.map(qualityDispatchMonth).filter(Boolean))].sort((left, right) => right.localeCompare(left))
  const departments = [...new Set(rows.flatMap(qualityDispatchDepartmentValues))].sort((left, right) => left.localeCompare(right, 'zh-CN'))
  return { months, departments }
}

export function qualityDispatchMatchesFilters(item = {}, filters = {}) {
  if (filters.month && qualityDispatchMonth(item) !== text(filters.month)) return false
  const moldKeyword = text(filters.moldNo).toLowerCase()
  if (moldKeyword && !qualityDispatchMoldNo(item).toLowerCase().includes(moldKeyword)) return false
  if (filters.department && !qualityDispatchDepartmentValues(item).includes(text(filters.department))) return false
  if (filters.stage && qualityDispatchStageFilterValue(item) !== text(filters.stage)) return false
  if (filters.processStatus && qualityDispatchProcessStatus(item) !== text(filters.processStatus)) return false
  return true
}

function qualityDispatchIsResponsible(item = {}, viewerId = 0) {
  const rawIds = item.responsibleUserIds ?? item.responsible_user_ids
  const ids = Array.isArray(rawIds) ? rawIds : text(rawIds).split(/[,，\s]+/).filter(Boolean)
  const primary = numericId(item.responsibleUserId ?? item.responsible_user_id)
  return Boolean(viewerId && [...ids, primary].map(numericId).includes(viewerId))
}

export function qualityDispatchCanAct(item = {}, viewer = {}) {
  const stage = qualityDispatchStage(item)
  const role = text(viewer.viewerRoleKey, viewer.roleKey).toLowerCase()
  const viewerId = numericId(viewer.viewerUserId ?? viewer.userId)
  if (['pending_quality_dispatch', 'pending_quality_archive'].includes(stage)) return QUALITY_ROLE_KEYS.has(role)
  if (['pending_solution', 'pending_parallel_processing'].includes(stage)) return qualityDispatchIsResponsible(item, viewerId)
  if (stage === 'pending_reporter_confirm') {
    return Boolean(viewerId && viewerId === numericId(item.reporterUserId ?? item.reporter_user_id))
  }
  return false
}

// 以下对齐网页端 agent/frontend QualityDispatchTodoPanel：
// 非品质工作台只有常驻会话里存在本角色的品质分发通知时才读取 ERP 列表，
// 且按工作台角色 + 上报人/责任人再过滤一次（后端按 ERP 账号角色过滤，管理员账号会拿到全部分发单）。
const QUALITY_DISPATCH_NOTIFICATION_TOPICS = new Set(['quality_dispatch', 'quality_exception'])
const QUALITY_DISPATCH_VISIBLE_STAGES = new Set([
  'pending_quality_dispatch',
  'pending_solution',
  'pending_parallel_processing',
  'pending_procurement_review',
  'pending_supplier_reply',
  'pending_buyer_confirmation',
  'pending_supplier_ack',
  'pending_procurement_archive',
  'pending_reporter_confirm',
  'pending_quality_archive',
  'archive',
  'closed'
])
// 网页端 procurementSessionEvents.filterRoleNotifications 只保留前 100 条
const ROLE_NOTIFICATION_LIMIT = 100

function normalizeRoleKey(value) {
  return text(value).toLowerCase().replace(/[^a-z0-9_-]/g, '')
}

function stringList(value) {
  return Array.isArray(value) ? value.map((item) => text(item)).filter(Boolean) : []
}

// 对齐网页端 todo/page.tsx roleNotificationsFromState：已读仍计入，只排除已清除（dismissed）的通知
export function qualityDispatchHasRoleNotification(state = {}, roleKey = '') {
  const source = isRecord(state) ? state : {}
  const role = normalizeRoleKey(roleKey)
  const viewerKey = text(source.roleNotificationViewerKey, source.role_notification_viewer_key)
  const dismissedByActor = source.role_notification_dismissed_by_actor || source.roleNotificationDismissedByActor
  const dismissedIds = new Set(viewerKey && isRecord(dismissedByActor) ? stringList(dismissedByActor[viewerKey]) : [])
  const rows = source.role_notifications || source.roleNotifications
  const seen = new Set()
  return (Array.isArray(rows) ? rows : [])
    .filter((item) => {
      if (!isRecord(item)) return false
      const id = text(item.id)
      if (id) {
        if (seen.has(id)) return false
        seen.add(id)
      }
      return Boolean(text(item.content))
    })
    .slice(0, ROLE_NOTIFICATION_LIMIT)
    .some((item) => {
      if (!QUALITY_DISPATCH_NOTIFICATION_TOPICS.has(text(item.topic))) return false
      if (dismissedIds.has(text(item.id))) return false
      if (!role) return true
      const payload = isRecord(item.payload) ? item.payload : {}
      const profileKey = normalizeRoleKey(text(
        item.roleProfileKey, item.role_profile_key, item.roleKey, item.role_key,
        payload.roleProfileKey, payload.role_profile_key, payload.roleKey, payload.role_key
      ))
      // 设计员/设计主管的 proactiveTopics 不含品质主题，缺少 roleProfileKey 的通知网页端同样不计入
      return Boolean(profileKey) && profileKey === role
    })
}

export function qualityDispatchPanelEnabled(roleKey = '', state = {}) {
  return QUALITY_ROLE_KEYS.has(normalizeRoleKey(roleKey)) || qualityDispatchHasRoleNotification(state, roleKey)
}

export function qualityDispatchViewerCanSee(item = {}, viewer = {}) {
  const stage = qualityDispatchStage(item) || 'pending_quality_dispatch'
  if (!QUALITY_DISPATCH_VISIBLE_STAGES.has(stage)) return false
  if (QUALITY_ROLE_KEYS.has(normalizeRoleKey(text(viewer.viewerRoleKey, viewer.roleKey)))) return true
  const viewerId = numericId(viewer.viewerUserId ?? viewer.userId)
  const reporterId = numericId(item.reporterUserId ?? item.reporter_user_id)
  // 上报方可全流程跟进自己上报的单据
  if (viewerId && reporterId && viewerId === reporterId) return true
  if (['pending_solution', 'pending_parallel_processing'].includes(stage)) return qualityDispatchIsResponsible(item, viewerId)
  return false
}

// 网页端按原始异常聚合：同一异常的分发、采购协商只保留一张卡片
export function qualityDispatchRowKey(item = {}, index = 0) {
  const exceptionId = text(item.exceptionId, item.exception_id)
  if (exceptionId) return `exception-${exceptionId}`
  return text(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no, `quality:${index}`)
}

export function qualityDispatchVisibleRowsForViewer(rows = [], viewer = {}) {
  const byKey = new Map()
  ;(Array.isArray(rows) ? rows : []).forEach((item, index) => {
    if (!isRecord(item) || !qualityDispatchViewerCanSee(item, viewer)) return
    // 网页端：可操作但缺少分发单号的行无法生成操作，直接跳过
    if (qualityDispatchCanAct(item, viewer) && !text(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no)) return
    byKey.set(qualityDispatchRowKey(item, index), item)
  })
  return Array.from(byKey.values())
}

export function qualityDispatchActionMode(item = {}, viewer = {}) {
  if (!qualityDispatchCanAct(item, viewer)) return ''
  const stage = qualityDispatchStage(item)
  if (['pending_solution', 'pending_parallel_processing'].includes(stage)) return 'solution'
  if (stage === 'pending_reporter_confirm') return 'confirm'
  if (stage === 'pending_quality_archive') return 'archive'
  if (stage === 'pending_quality_dispatch') return 'dispatch'
  return ''
}

export function qualityDispatchActionLabel(item = {}, viewer = {}) {
  const mode = qualityDispatchActionMode(item, viewer)
  if (!mode) return '查看详情'
  if (mode === 'dispatch') return '分发异常'
  if (mode === 'confirm') return '确认方案'
  if (mode === 'archive') return '归档'
  const hasSolution = text(item.solutionContent, item.solution_content)
  return hasSolution ? '更新填写' : '填写解决方法'
}
