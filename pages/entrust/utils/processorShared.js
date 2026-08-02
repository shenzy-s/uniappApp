export function trimText(value) {
  return value == null ? '' : String(value).trim()
}

export function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text.length > 0 ? text : fallback
}

export function toNumber(value, fallback = 0) {
  const parsed = Number(value ?? fallback)
  return Number.isNaN(parsed) ? fallback : parsed
}

export function parseNumberInput(value) {
  const text = trimText(value)
  if (!text) return null
  const parsed = Number(text)
  return Number.isNaN(parsed) ? null : parsed
}

export function formatNumberText(value, precision = 2) {
  const text = toNumber(value, 0).toFixed(precision)
  return text.includes('.') ? text.replace(/\.?0+$/, '') || '0' : text
}

export function formatMoney(value) {
  return `CNY ${formatNumberText(value, 2)}`
}

export function formatDateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

export function firstPartFromScope(scope = []) {
  const first = Array.isArray(scope) && scope.length ? scope[0] : {}
  return {
    moldCode: first.mold_code || first.moldCode || '',
    partCode: first.part_no || first.part_code || first.partNo || first.partCode || '',
  }
}

export function orderStageText(stage) {
  return {
    pending_accept: '待接单',
    accepted: '已接单',
    material_receiving: '原料收货',
    producing: '生产中',
    shipping: '成品在途',
    delivered: '已交付',
  }[stage] || displayText(stage)
}

export function invitationStatusText(status) {
  return {
    sent: '待填写',
    draft_quoted: '填写中',
    quoted: '已报价',
    declined: '已拒绝',
  }[status] || displayText(status)
}

export function partStatusText(status) {
  return {
    pending: '待开始',
    in_progress: '进行中',
    completed: '已完成',
  }[status] || displayText(status)
}

export function receiptStatusText(status) {
  return {
    pending: '未收货',
    received: '已收货',
    partial: '部分收货',
    problem: '异常',
  }[status] || displayText(status)
}

export function normalizeProgress(status, progressPct) {
  const pct = Math.min(Math.max(Number(progressPct || 0), 0), 100)
  if (status === 'completed' || pct >= 100) return { status: 'completed', progressPct: 100 }
  if (status === 'pending' || pct <= 0) return { status: 'pending', progressPct: 0 }
  return { status: 'in_progress', progressPct: Math.min(Math.max(pct, 1), 99) }
}
