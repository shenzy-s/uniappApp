function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function number(value, fallback = 0) {
  const result = Number(value)
  return Number.isFinite(result) ? result : fallback
}

function text(value) {
  return value == null ? '' : String(value).trim()
}

export function normalizeDispatchTrace(payload) {
  const root = record(payload)
  const source = Object.keys(record(root.data)).length ? record(root.data) : root
  return {
    orderId: number(source.orderId ?? source.order_id),
    orderNo: text(source.orderNo ?? source.order_no),
    queueSize: number(source.queueSize ?? source.queue_size),
    queueIndex: number(source.queueIndex ?? source.queue_index),
    progressLabel: text(source.progressLabel ?? source.progress_label),
    deadline: text(source.deadline) || null,
    attempts: (Array.isArray(source.attempts) ? source.attempts : []).map((row) => ({
      queueIndex: number(row.queueIndex ?? row.queue_index),
      supplierId: number(row.supplierId ?? row.supplier_id),
      supplierName: text(row.supplierName ?? row.supplier_name),
      result: text(row.result),
      declineReason: text(row.declineReason ?? row.decline_reason),
      sentAt: text(row.sentAt ?? row.sent_at) || null,
      respondedAt: text(row.respondedAt ?? row.responded_at) || null,
    })).sort((left, right) => left.queueIndex - right.queueIndex),
  }
}

export function dispatchResultLabel(result) {
  return {
    pending: '等待响应',
    accepted: '已接单',
    declined: '已拒单',
    timeout: '超时未响应',
  }[text(result)] || text(result) || '—'
}

