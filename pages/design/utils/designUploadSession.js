function isRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value)
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

// ERP design-upload session routes use the database integer id. AI
// conversation responses also expose a UUID `session_id`; never send that
// conversation id to the ERP upload-session routes.
export function normalizeDesignUploadSessionId(value) {
  const text = firstText(value)
  if (!/^\d+$/.test(text)) return ''
  const numeric = Number(text)
  return Number.isSafeInteger(numeric) && numeric > 0 ? String(numeric) : ''
}

function payloadObjects(source) {
  const queue = [source]
  const result = []
  const seen = new Set()
  while (queue.length && result.length < 32) {
    const current = queue.shift()
    if (!isRecord(current) || seen.has(current)) continue
    seen.add(current)
    result.push(current)
    Object.values(current).forEach((value) => {
      if (isRecord(value)) queue.push(value)
      else if (Array.isArray(value)) value.forEach((item) => isRecord(item) && queue.push(item))
    })
  }
  return result
}

export function extractDesignUploadSessionId(source) {
  const keys = [
    'uploadSessionId', 'upload_session_id', 'parseSessionId', 'parse_session_id',
    'drawingSessionId', 'drawing_session_id', 'designUploadSessionId', 'design_upload_session_id',
    'sessionId', 'session_id'
  ]
  const objects = payloadObjects(source)
  // Agent conversations also expose their own `sessionId`; prefer the ERP
  // parse session everywhere before considering that generic fallback.
  for (const object of objects) {
    for (const key of keys) {
      if (key === 'sessionId' || key === 'session_id') continue
      const value = normalizeDesignUploadSessionId(object[key])
      if (value) return value
    }
  }
  for (const object of objects) {
    const value = normalizeDesignUploadSessionId(object.sessionId ?? object.session_id)
    if (value) return value
  }
  return ''
}

export function unwrapDesignUploadPayload(source) {
  let current = source
  for (let index = 0; index < 5; index += 1) {
    if (!isRecord(current)) return {}
    const nested = current.data ?? current.result ?? current.payload ?? current.parseResult ?? current.parse_result
    if (!isRecord(nested) || nested === current) return current
    current = nested
  }
  return isRecord(current) ? current : {}
}

const DRAWING_PROCESSING_STATES = new Set([
  'drawing_processing',
  'processing',
  'pending',
  'queued',
  'claimed',
  'matching',
  'pricing',
  'drawing-analysis',
  'archive',
  'retry-wait',
])

const DRAWING_FINAL_STATES = new Set([
  'parsed',
  'imported',
  'completed',
  'drawing_failed',
  'failed',
  'error',
])

const DRAWING_STATUS_KEYS = new Set([
  'data',
  'result',
  'payload',
  'parseResult',
  'parse_result',
  'state',
  'drawingStatus',
  'drawing_status',
  'procurement_design_import',
  'procurementDesignImport',
])

const DRAWING_STATUS_FIELDS = [
  'drawingProcessing',
  'drawing_processing',
  'drawingProcessingStatus',
  'drawing_processing_status',
  'progressPercent',
  'progress_percent',
  'processingPhase',
  'processing_phase',
  'phase',
  'drawingProcessingMessage',
  'drawing_processing_message',
]

function hasDrawingStatusFields(object) {
  return DRAWING_STATUS_FIELDS.some((key) => {
    const value = object[key]
    return value !== undefined && value !== null && (typeof value !== 'string' || value.trim() !== '')
  })
}

function drawingStatusObjects(source) {
  const queue = [{ value: source, allowStatus: true }]
  const result = []
  const seen = new Set()
  while (queue.length && result.length < 32) {
    const entry = queue.shift()
    const current = entry?.value
    if (!isRecord(current) || seen.has(current)) continue
    seen.add(current)
    result.push({ object: current, allowStatus: Boolean(entry.allowStatus) })
    Object.entries(current).forEach(([key, value]) => {
      if (isRecord(value)) {
        queue.push({
          value,
          allowStatus: Boolean(entry.allowStatus || DRAWING_STATUS_KEYS.has(key) || hasDrawingStatusFields(value)),
        })
      } else if (Array.isArray(value)) {
        value.forEach((item) => {
          if (isRecord(item)) queue.push({ value: item, allowStatus: false })
        })
      }
    })
  }
  return result
}

function normalizedStatus(value) {
  return firstText(value).toLowerCase()
}

export function designUploadDrawingProcessing(source, fallback = false) {
  let explicit = null
  for (const { object, allowStatus } of drawingStatusObjects(source)) {
    if (!allowStatus) continue
    if (object.drawingProcessing !== undefined || object.drawing_processing !== undefined) {
      if (Boolean(object.drawingProcessing ?? object.drawing_processing)) return true
      explicit = false
    }
    const drawingStatus = normalizedStatus(object.drawingProcessingStatus ?? object.drawing_processing_status)
    if (DRAWING_PROCESSING_STATES.has(drawingStatus)) return true
    if (allowStatus) {
      const status = normalizedStatus(object.status)
      if (DRAWING_PROCESSING_STATES.has(status)) return true
      if (DRAWING_FINAL_STATES.has(status)) explicit = false
    }
  }
  return explicit === null ? Boolean(fallback) : explicit
}

export function designUploadHasDrawingStatus(source) {
  return drawingStatusObjects(source).some(({ object, allowStatus }) => {
    if (hasDrawingStatusFields(object)) return true
    if (!allowStatus) return false
    const status = normalizedStatus(object.status)
    return DRAWING_PROCESSING_STATES.has(status) || DRAWING_FINAL_STATES.has(status)
  })
}

export function designUploadDrawingStatus(source) {
  for (const { object, allowStatus } of drawingStatusObjects(source)) {
    if (!allowStatus) continue
    const value = firstText(object.drawingProcessingStatus, object.drawing_processing_status)
    if (value) return value
  }
  for (const { object, allowStatus } of drawingStatusObjects(source)) {
    if (!allowStatus) continue
    const value = firstText(object.status)
    if (value) return value
  }
  return 'completed'
}

export function designUploadStatusIsProcessing(source, fallback = false) {
  if (designUploadDrawingProcessing(source, fallback)) return true
  return DRAWING_PROCESSING_STATES.has(designUploadDrawingStatus(source).toLowerCase())
}

function booleanLike(value) {
  if (value === true) return true
  if (value === false || value === null || value === undefined) return false
  return ['true', '1', 'yes', 'y'].includes(String(value).trim().toLowerCase())
}

export function designUploadRematchQueued(source) {
  return payloadObjects(source).some((object) =>
    booleanLike(object.rematchQueued ?? object.rematch_queued)
  )
}

export function designUploadRematchIsProcessing(source) {
  return designUploadRematchQueued(source) || designUploadStatusIsProcessing(source)
}

function eventSequence(event = {}) {
  const value = event.seq ?? event.eventSeq ?? event.event_seq ?? event.sequence
  const sequence = Number(value)
  return Number.isFinite(sequence) ? sequence : 0
}

export function designUploadLatestEventSeq(state = {}) {
  const events = Array.isArray(state?.events)
    ? state.events
    : Array.isArray(state?.eventLog)
      ? state.eventLog
      : Array.isArray(state?.event_log)
        ? state.event_log
        : []
  return events.reduce((latest, event) => Math.max(latest, eventSequence(event)), 0)
}

function eventType(event = {}) {
  return firstText(event.type, event.eventType, event.event_type, event.name).toLowerCase()
}

function eventContainsDesignResult(event = {}) {
  if (!isRecord(event)) return false
  if (eventType(event).includes('procurement.design_mold_repair.report')) return true
  if (eventType(event).includes('design_import') && /(parsed|imported|result|report|complete|completed)/.test(eventType(event))) return true
  return payloadObjects(event).some((object) =>
    firstText(object.type, object.widgetType, object.widget_type).toLowerCase() === 'procurement.design_mold_repair.report'
  )
}

export function designUploadResultEventAfter(state = {}, afterSequence = 0) {
  const events = Array.isArray(state?.events)
    ? state.events
    : Array.isArray(state?.eventLog)
      ? state.eventLog
      : Array.isArray(state?.event_log)
        ? state.event_log
        : []
  return events.some((event) => eventSequence(event) > Number(afterSequence || 0) && eventContainsDesignResult(event))
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function designAgentSessionState(source) {
  if (!isRecord(source)) return {}
  const data = isRecord(source.data) ? source.data : {}
  return isRecord(source.state)
    ? source.state
    : isRecord(data.state)
      ? data.state
      : isRecord(data.session?.state)
        ? data.session.state
        : data
}

/**
 * The Agent backend owns deferred drawing processing for AI uploads. Poll the
 * AI conversation until its design-import state is final, matching the Web UI.
 */
export async function waitForDesignAgentSessionUploadCompletion(api, conversationSessionId, options = {}) {
  const id = firstText(conversationSessionId)
  if (!id || !api?.getSession) return { completed: false, cancelled: false, timedOut: false, state: {} }
  const interval = Math.max(Number(options.interval) || 2000, 250)
  const maxAttempts = Math.max(Number(options.maxAttempts) || 300, 1)
  const isCurrent = typeof options.isCurrent === 'function' ? options.isCurrent : () => true
  const startedAfterEventSeq = Number(options.startedAfterEventSeq)
  const hasEventBoundary = Number.isFinite(startedAfterEventSeq)
  let latestState = {}
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (!isCurrent()) return { completed: false, cancelled: true, timedOut: false, state: latestState }
    if (attempt > 0) await wait(interval)
    if (!isCurrent()) return { completed: false, cancelled: true, timedOut: false, state: latestState }
    let response
    try {
      response = await api.getSession(id)
    } catch (error) {
      options.onError?.(error)
      continue
    }
    if (Number(response?.code) >= 400) {
      options.onError?.(response)
      continue
    }
    latestState = options.extractState?.(response) || designAgentSessionState(response)
    options.onState?.(latestState, response)
    const current = latestState.procurement_design_import || latestState.procurementDesignImport
    if (!isRecord(current) || !Object.keys(current).length) continue
    const status = firstText(current.importStatus, current.import_status, current.status).toLowerCase()
    if (!designUploadDrawingProcessing(current) && status !== 'drawing_processing') {
      if (hasEventBoundary && !designUploadResultEventAfter(latestState, startedAfterEventSeq)) continue
      return { completed: true, cancelled: false, timedOut: false, state: latestState }
    }
  }
  return { completed: false, cancelled: false, timedOut: true, state: latestState }
}

/**
 * Waits for ERP's asynchronous drawing job and returns the final session result.
 * The callbacks let each AI page refresh its Agent conversation while waiting.
 */
export async function waitForDesignUploadCompletion(api, uploadSessionId, options = {}) {
  const id = normalizeDesignUploadSessionId(uploadSessionId)
  if (!id || !api?.getDesignUploadDrawingStatus) return { processing: false, result: null, status: {} }
  const interval = Math.max(Number(options.interval) || 700, 250)
  const maxAttempts = Math.max(Number(options.maxAttempts) || 180, 1)
  let statusPayload = {}
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const statusResponse = await api.getDesignUploadDrawingStatus(id)
    if (Number(statusResponse?.code) >= 400) throw new Error(statusResponse.message || '图纸处理状态读取失败')
    statusPayload = unwrapDesignUploadPayload(statusResponse?.data ?? statusResponse)
    options.onStatus?.(statusPayload)
    const processing = designUploadStatusIsProcessing(statusPayload, true)
    const state = designUploadDrawingStatus(statusPayload).toLowerCase()
    if (!processing && state !== 'processing' && state !== 'pending' && state !== 'queued') {
      if (['failed', 'error', 'drawing_failed'].includes(state)) throw new Error(firstText(statusPayload.drawingProcessingMessage, statusPayload.drawing_processing_message, '图纸处理失败'))
      const resultResponse = api.getDesignUploadResult ? await api.getDesignUploadResult(id) : null
      if (Number(resultResponse?.code) >= 400) throw new Error(resultResponse.message || '设计上传结果读取失败')
      const result = resultResponse ? unwrapDesignUploadPayload(resultResponse?.data ?? resultResponse) : statusPayload
      const resultState = designUploadDrawingStatus(result).toLowerCase()
      if (designUploadStatusIsProcessing(result)) {
        options.onStatus?.(result)
        if (attempt < maxAttempts - 1) await wait(interval)
        continue
      }
      if (['failed', 'error', 'drawing_failed'].includes(resultState)) {
        throw new Error(firstText(result.drawingProcessingMessage, result.drawing_processing_message, '图纸处理失败'))
      }
      options.onResult?.(result)
      return { processing: false, result, status: statusPayload }
    }
    if (attempt < maxAttempts - 1) await wait(interval)
  }
  throw new Error('图纸处理超时，请稍后重新进入会话查看')
}
