export const RECONCILE_CANDIDATE_PAGE_SIZE = 10

export function reconcileMonthFromDateRange(dateFrom = '', dateTo = '') {
  const boundary = String(dateTo || dateFrom || '').trim()
  const match = boundary.match(/^(\d{4}-(?:0[1-9]|1[0-2]))/)
  return match?.[1] || ''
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
