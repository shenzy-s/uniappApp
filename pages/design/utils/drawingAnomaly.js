const DRAWING_FILE_EXTENSIONS = new Set([
  'dxf',
  'dwg',
  'pdf',
  'png',
  'jpg',
  'jpeg',
  'bmp',
  'webp',
  'svg'
])

export const DRAWING_ANOMALY_TOPIC = 'processor_drawing_anomaly_reported'

export function textValue(value, fallback = '') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

export function notificationPayload(notification = {}) {
  if (notification?.payload && typeof notification.payload === 'object' && !Array.isArray(notification.payload)) {
    return notification.payload
  }
  if (typeof notification?.payload !== 'string' || !notification.payload.trim()) return {}
  try {
    const payload = JSON.parse(notification.payload)
    return payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
  } catch (error) {
    return {}
  }
}

export function notificationType(notification = {}) {
  const payload = notificationPayload(notification)
  return [
    notification.notificationType,
    notification.notification_type,
    notification.topic,
    notification.type,
    payload.notificationType,
    payload.notification_type,
    payload.topic,
    payload.type
  ].map((value) => textValue(value)).find(Boolean) || ''
}

export function isDrawingAnomalyNotification(notification = {}) {
  return notificationType(notification) === DRAWING_ANOMALY_TOPIC
}

function notificationField(notification = {}, payload = {}, ...keys) {
  for (const key of keys) {
    const notificationValue = textValue(notification[key])
    if (notificationValue) return notificationValue
    const payloadValue = textValue(payload[key])
    if (payloadValue) return payloadValue
  }
  return ''
}

export function drawingAnomalyOrderNo(notification = {}) {
  const payload = notificationPayload(notification)
  return notificationField(notification, payload, 'orderNo', 'order_no')
}

export function drawingAnomalyCreatedAt(notification = {}) {
  const payload = notificationPayload(notification)
  return notificationField(notification, payload, 'createdAt', 'created_at')
}

export function drawingAnomalySearchText(notification = {}) {
  const payload = notificationPayload(notification)
  return [
    notificationField(notification, payload, 'title', 'meta'),
    notificationField(notification, payload, 'message', 'content', 'summary', 'description', 'anomalyDescription', 'anomaly_description', 'exceptionDescription', 'exception_description'),
    notificationField(notification, payload, 'orderNo', 'order_no'),
    notificationField(notification, payload, 'projectNo', 'project_no'),
    notificationField(notification, payload, 'moldNo', 'mold_no'),
    notificationField(notification, payload, 'partNo', 'part_no'),
    notificationField(notification, payload, 'supplierName', 'supplier_name', 'processorName', 'processor_name')
  ].filter(Boolean).join(' ')
}

function notificationSourceKey(notification, source, index) {
  return `${source}:${notificationId(notification) || index}`
}

export function normalizeDrawingAnomalyNotifications(roleNotifications = [], erpNotifications = []) {
  const byOrder = new Map()

  function append(rows, source) {
    const list = Array.isArray(rows) ? rows : []
    list.forEach((notification, index) => {
      if (!isDrawingAnomalyNotification(notification)) return
      const normalized = { ...notification, __notificationSource: source }
      const orderNo = drawingAnomalyOrderNo(normalized)
      const key = orderNo || notificationSourceKey(normalized, source, index)
      if (source === 'erp' && orderNo && byOrder.has(orderNo)) return
      byOrder.set(key, normalized)
    })
  }

  // Role notifications are the resident-session view and therefore win when
  // the same order is present in both notification stores.
  append(roleNotifications, 'role')
  append(erpNotifications, 'erp')

  return Array.from(byOrder.values()).sort((left, right) => {
    const leftTime = new Date(drawingAnomalyCreatedAt(left)).getTime()
    const rightTime = new Date(drawingAnomalyCreatedAt(right)).getTime()
    const safeLeft = Number.isNaN(leftTime) ? 0 : leftTime
    const safeRight = Number.isNaN(rightTime) ? 0 : rightTime
    return safeRight - safeLeft
  })
}

export function isDrawingAnomalyDateInRange(value, dateFrom = '', dateTo = '') {
  if (!dateFrom && !dateTo) return true
  const day = textValue(value).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  return (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo)
}

export function filterDrawingAnomalyNotifications(rows = [], { keyword = '', dateFrom = '', dateTo = '' } = {}) {
  const normalizedKeyword = textValue(keyword).toLowerCase().replace(/\s+/g, '')
  return (Array.isArray(rows) ? rows : []).filter((notification) => {
    const searchable = drawingAnomalySearchText(notification).toLowerCase().replace(/\s+/g, '')
    if (normalizedKeyword && !searchable.includes(normalizedKeyword)) return false
    return isDrawingAnomalyDateInRange(drawingAnomalyCreatedAt(notification), dateFrom, dateTo)
  })
}

function nonNegativeCount(value) {
  const count = Number(value)
  return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0
}

export function drawingAnomalyPanelSummary({
  rows = [],
  visibleRows = rows,
  loaded = false,
  loading = false,
  error = '',
  previousTotalCount = 0,
  previousVisibleCount = previousTotalCount,
  expanded = false
} = {}) {
  const normalizedRows = Array.isArray(rows) ? rows : []
  const normalizedVisibleRows = Array.isArray(visibleRows) ? visibleRows : []
  const countReady = Boolean(loaded) || normalizedRows.length > 0
  const totalCount = countReady
    ? normalizedRows.length
    : nonNegativeCount(previousTotalCount)
  const visibleCount = countReady
    ? Math.min(normalizedVisibleRows.length, totalCount)
    : Math.min(nonNegativeCount(previousVisibleCount), totalCount)

  return {
    totalCount,
    visibleCount,
    countReady,
    loaded: Boolean(loaded),
    loading: Boolean(loading),
    expanded: Boolean(expanded),
    panelVisible: Boolean(loading || textValue(error) || countReady || totalCount > 0)
  }
}

export function notificationId(notification = {}) {
  return textValue(notification.id, textValue(notification.notificationId, notification.notification_id))
}

function actionValue(action = {}, camelKey, snakeKey) {
  return action?.[camelKey] ?? action?.[snakeKey]
}

function stringRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => item !== null && item !== undefined && typeof item !== 'object')
      .map(([key, item]) => [key, String(item)])
  )
}

export function agentNotificationActions(notification = {}) {
  const payload = notificationPayload(notification)
  const rawActions = Array.isArray(payload.uiActions)
    ? payload.uiActions
    : Array.isArray(payload.ui_actions)
      ? payload.ui_actions
      : []

  if (rawActions.length > 0) {
    return rawActions
      .map((action) => {
        if (!action || typeof action !== 'object' || Array.isArray(action)) return null
        const actionType = actionValue(action, 'actionType', 'action_type')
        const routePath = actionValue(action, 'routePath', 'route_path')
        if (typeof actionType !== 'string' || typeof action.title !== 'string') return null
        if (actionType === 'erp.page.open' && typeof routePath !== 'string') return null
        return {
          ...action,
          actionType,
          routePath: typeof routePath === 'string' ? routePath : '',
          routeQuery: actionValue(action, 'routeQuery', 'route_query'),
          title: action.title
        }
      })
      .filter(Boolean)
  }

  const orderNo = textValue(payload.orderNo, textValue(payload.order_no, textValue(payload.projectNo, payload.project_no)))
  const orderId = payload.orderId ?? payload.order_id
  if (orderNo || (orderId !== null && orderId !== undefined && String(orderId).trim())) {
    const routeQuery = {
      ...(stringRecord(payload.routeQuery ?? payload.route_query) ?? { from: 'agent', autoOpen: '1' })
    }
    if (orderNo) routeQuery.orderNo = orderNo
    if (orderId !== null && orderId !== undefined && String(orderId).trim()) routeQuery.order_id = String(orderId)
    return [{
      id: `notify-${notificationId(notification)}`,
      title: orderNo ? `查看 ${orderNo}` : '查看工单',
      description: textValue(notification.title),
      actionType: 'erp.page.open',
      routePath: textValue(payload.routePath, textValue(payload.route_path, '/outsource/order')),
      routeQuery,
      prompt: orderNo ? `${orderNo} 进度怎么样` : '',
      riskLevel: 'low'
    }]
  }

  const projectNo = textValue(payload.projectNo, textValue(payload.project_no, textValue(payload.projectId, payload.project_id)))
  return [{
    id: `notify-${notificationId(notification)}`,
    title: '查看报价',
    description: textValue(notification.title),
    actionType: 'chat.suggested_question.send',
    prompt: projectNo ? `${projectNo} 查看报价` : '查看报价',
    riskLevel: 'low'
  }]
}

export function notificationPrompt(notification = {}) {
  const action = agentNotificationActions(notification).find((item) => (
    item.actionType === 'chat.suggested_question.send' && textValue(item.prompt)
  ))
  return textValue(action?.prompt)
}

function isDrawingFile(url, name = '') {
  const candidate = textValue(name, textValue(url)).split(/[?#]/, 1)[0].replace(/\\/g, '/')
  const fileName = candidate.slice(candidate.lastIndexOf('/') + 1)
  const extension = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : ''
  return DRAWING_FILE_EXTENSIONS.has(extension)
}

export function parseDrawingAttachments(value, exceptionId = '') {
  if (!value) return []
  const seen = new Set()
  const result = []
  const normalizedExceptionId = textValue(exceptionId)

  function append(urlValue, nameValue = '') {
    const url = textValue(urlValue)
    if (!url || seen.has(url) || url === '[object File]' || url === '[object Object]' || !isDrawingFile(url, nameValue)) return
    seen.add(url)
    result.push({
      name: textValue(nameValue, url.split(/[?#]/, 1)[0].replace(/\\/g, '/').split('/').pop() || '附件'),
      url
    })
  }

  function appendMoldRepairArtifacts(record = {}) {
    const specs = [
      { path: record.dxfPath, name: record.dxfName, kind: 'dxf' },
      { path: record.newPngPath || record.pngPath, name: record.newPngName || record.pngName, kind: 'new-png' },
      { path: record.oldPngPath, name: record.oldPngName, kind: 'old-png' }
    ]
    specs.forEach((spec) => {
      if (!textValue(spec.path)) return
      const url = normalizedExceptionId
        ? `/design/upload/mold-repair/${encodeURIComponent(normalizedExceptionId)}/drawing/${spec.kind}`
        : spec.path
      append(url, spec.name)
    })
  }

  function parseItem(item) {
    if (!item) return
    if (Array.isArray(item)) {
      item.forEach(parseItem)
      return
    }
    if (typeof item === 'object') {
      const record = item
      if (record.moldRepair && typeof record.moldRepair === 'object' && !Array.isArray(record.moldRepair)) {
        appendMoldRepairArtifacts(record.moldRepair)
        return
      }
      const url = record.url || record.fileUrl || record.file_url || record.path
      if (url) {
        append(url, record.name || record.fileName || record.file_name)
        return
      }
      const nested = [record.attachments, record.files, record.drawingFiles, record.drawing_files]
      nested.forEach(parseItem)
      return
    }

    const raw = textValue(item)
    if (!raw) return
    if (raw.startsWith('{') || raw.startsWith('[')) {
      try {
        parseItem(JSON.parse(raw))
        return
      } catch (error) {
        // Legacy payloads can contain plain paths instead of valid JSON.
      }
    }
    raw.split(',').forEach((part) => append(part))
  }

  parseItem(value)
  return result
}
