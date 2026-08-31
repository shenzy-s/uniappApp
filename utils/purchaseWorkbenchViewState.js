const VIEW_STATE_VERSION = 1
const MAX_EXPANSION_KEYS = 500

const TODO_TABS = new Set(['workbench', 'exception', 'drawing'])
const MODES = new Set(['todo', 'orderCenter', 'chat'])
const WORKBENCH_STATUS_COUNT = 7
const TRACE_VIEWS = new Set(['all', 'active', 'reconciled'])
const TRACE_SHIPMENT_STATUSES = new Set(['all', 'shipped', 'not_shipped'])
const EXCEPTION_FILTERS = new Set(['active', 'archived'])

function text(...values) {
  const value = values.find((item) => item != null && String(item).trim())
  return value == null ? '' : String(value).trim()
}

function profileIdentity(profile = {}) {
  const source = profile?.user && !profile?.userId && !profile?.user_id ? profile.user : profile
  return text(
    source.userId,
    source.user_id,
    source.id,
    source.uid,
    source.userName,
    source.user_name,
    source.username
  )
}

export function purchaseWorkbenchViewStateKey(profile = {}, role = 'purchase_user') {
  return `purchase-workbench-view:v${VIEW_STATE_VERSION}:${text(role) || 'purchase_user'}:${profileIdentity(profile) || 'anonymous'}`
}

function normalizeBooleanMap(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.entries(value)
    .slice(0, MAX_EXPANSION_KEYS)
    .reduce((result, [key, item]) => {
      const normalizedKey = text(key)
      if (normalizedKey && item === true) result[normalizedKey] = true
      return result
    }, {})
}

function normalizeIndex(value, max, fallback = 0) {
  const index = Number(value)
  return Number.isInteger(index) && index >= 0 && index < max ? index : fallback
}

export function normalizePurchaseWorkbenchViewState(value = {}) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  return {
    version: VIEW_STATE_VERSION,
    currentMode: MODES.has(source.currentMode) ? source.currentMode : 'todo',
    activeTodoTab: TODO_TABS.has(source.activeTodoTab) ? source.activeTodoTab : 'workbench',
    workbenchMoldNoSearch: text(source.workbenchMoldNoSearch),
    workbenchStatusIndex: normalizeIndex(source.workbenchStatusIndex, WORKBENCH_STATUS_COUNT),
    expandedWorkbenchGroups: normalizeBooleanMap(source.expandedWorkbenchGroups),
    expandedWorkbenchRows: normalizeBooleanMap(source.expandedWorkbenchRows),
    expandedTodoDetails: normalizeBooleanMap(source.expandedTodoDetails),
    expandedTodoDetailGroups: normalizeBooleanMap(source.expandedTodoDetailGroups),
    expandedPublishGroups: normalizeBooleanMap(source.expandedPublishGroups),
    supplierExceptionExpanded: source.supplierExceptionExpanded === true,
    supplierExceptionFilter: EXCEPTION_FILTERS.has(source.supplierExceptionFilter) ? source.supplierExceptionFilter : 'active',
    drawingAnomalyExpanded: source.drawingAnomalyExpanded === true,
    traceQuery: text(source.traceQuery),
    traceQueryDraft: text(source.traceQueryDraft),
    traceView: TRACE_VIEWS.has(source.traceView) ? source.traceView : 'all',
    traceShipmentStatus: TRACE_SHIPMENT_STATUSES.has(source.traceShipmentStatus) ? source.traceShipmentStatus : 'all',
    expandedTraceGroups: normalizeBooleanMap(source.expandedTraceGroups),
    selectedTraceKey: text(source.selectedTraceKey)
  }
}

export function serializePurchaseWorkbenchViewState(state = {}) {
  return JSON.stringify(normalizePurchaseWorkbenchViewState(state))
}

export function parsePurchaseWorkbenchViewState(raw) {
  if (!raw) return normalizePurchaseWorkbenchViewState()
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    if (parsed?.version !== VIEW_STATE_VERSION) return normalizePurchaseWorkbenchViewState()
    return normalizePurchaseWorkbenchViewState(parsed)
  } catch (_) {
    return normalizePurchaseWorkbenchViewState()
  }
}

export const PURCHASE_WORKBENCH_VIEW_STATE_VERSION = VIEW_STATE_VERSION
