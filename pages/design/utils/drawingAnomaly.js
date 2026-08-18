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

export function notificationId(notification = {}) {
  return textValue(notification.id, textValue(notification.notificationId, notification.notification_id))
}

export function notificationPrompt(notification = {}) {
  const payload = notificationPayload(notification)
  const actions = [
    ...(Array.isArray(notification.uiActions) ? notification.uiActions : []),
    ...(Array.isArray(notification.ui_actions) ? notification.ui_actions : []),
    ...(Array.isArray(payload.uiActions) ? payload.uiActions : []),
    ...(Array.isArray(payload.ui_actions) ? payload.ui_actions : [])
  ]
  const action = actions.find((item) => {
    const type = textValue(item?.actionType, textValue(item?.action_type))
    return type === 'chat.suggested_question.send' && textValue(item?.prompt)
  })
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
