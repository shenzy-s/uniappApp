export const RECONCILE_CANDIDATE_PAGE_SIZE = 10

export function reconcileMonthFromDateRange(dateFrom = '', dateTo = '') {
  const boundary = String(dateTo || dateFrom || '').trim()
  const match = boundary.match(/^(\d{4}-(?:0[1-9]|1[0-2]))/)
  return match?.[1] || ''
}

export function reconcileMonthDateRange(month = '') {
  const normalized = String(month || '').trim()
  const match = normalized.match(/^(\d{4})-(0[1-9]|1[0-2])$/)
  if (!match) return { from: '', to: '' }
  const year = Number(match[1])
  const monthIndex = Number(match[2])
  const lastDay = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate()
  return {
    from: `${normalized}-01`,
    to: `${normalized}-${String(lastDay).padStart(2, '0')}`
  }
}

export function shiftReconcileDate(value, days = 0) {
  const day = String(value || '').trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return ''
  const [year, month, date] = day.split('-').map(Number)
  const shifted = new Date(Date.UTC(year, month - 1, date + (Number(days) || 0)))
  return [
    shifted.getUTCFullYear(),
    String(shifted.getUTCMonth() + 1).padStart(2, '0'),
    String(shifted.getUTCDate()).padStart(2, '0')
  ].join('-')
}

export function isReconcileEndAfterStart(dateFrom = '', dateTo = '') {
  const from = String(dateFrom || '').trim().slice(0, 10)
  const to = String(dateTo || '').trim().slice(0, 10)
  if (!from || !to) return true
  return to > from
}

export function isReconcileDateInRange(value, dateFrom = '', dateTo = '') {
  if (!dateFrom && !dateTo) return true
  const day = String(value || '').slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false
  return (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo)
}

export function reconcileCandidatePageCount(groups = [], pageSize = RECONCILE_CANDIDATE_PAGE_SIZE) {
  const safePageSize = Math.max(Number(pageSize) || RECONCILE_CANDIDATE_PAGE_SIZE, 1)
  return Math.max(1, Math.ceil((Array.isArray(groups) ? groups.length : 0) / safePageSize))
}

export function paginateReconcileCandidateGroups(groups = [], page = 1, pageSize = RECONCILE_CANDIDATE_PAGE_SIZE) {
  const safePageSize = Math.max(Number(pageSize) || RECONCILE_CANDIDATE_PAGE_SIZE, 1)
  const safePage = Math.max(Number(page) || 1, 1)
  return (Array.isArray(groups) ? groups : []).slice(
    (safePage - 1) * safePageSize,
    safePage * safePageSize
  )
}
