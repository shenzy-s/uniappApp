export function trimText(value) {
  return value == null ? '' : String(value).trim()
}

export function hasText(value) {
  return trimText(value).length > 0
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
  return toNumber(value, 0).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

export function formatMoney(value) {
  return `CNY ${formatNumberText(value, 2)}`
}

export function formatPercent(value) {
  return `${formatNumberText(value, 2)}%`
}

export function formatDateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

export function today() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
