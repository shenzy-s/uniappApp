const COUNT_FIELDS = [
  'rawRecordCount',
  'purchaseRequestCount',
  'purchaseOrderCount',
  'moldProjectCount',
  'materialGroupCount',
  'materialDetailCount',
  'actionableCount',
  'riskCount'
]

function object(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function array(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : []
}

function text(value, fallback = '') {
  if (value === undefined || value === null) return fallback
  const normalized = String(value).trim()
  return normalized || fallback
}

function boolean(value, fallback = false) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const normalized = text(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(normalized)) return true
  if (['false', '0', 'no', 'n'].includes(normalized)) return false
  return fallback
}

function count(value) {
  const normalized = Number(value)
  return Number.isFinite(normalized) ? Math.max(Math.trunc(normalized), 0) : 0
}

function counts(source = {}) {
  return COUNT_FIELDS.reduce((result, field) => {
    result[field] = count(source[field])
    return result
  }, {})
}

export function normalizeStatus(status = {}) {
  const source = object(status)
  const nextAction = object(source.nextAction)
  return {
    code: text(source.code, 'unknown'),
    label: text(source.label, '待确认'),
    tone: ['muted', 'pending', 'active', 'accepting', 'done', 'danger'].includes(source.tone)
      ? source.tone
      : 'muted',
    processStatus: text(source.processStatus),
    riskStatus: text(source.riskStatus) || null,
    nextAction: Object.keys(nextAction).length
      ? {
          code: text(nextAction.code),
          label: text(nextAction.label),
          priority: count(nextAction.priority),
          actionable: nextAction.actionable === true
        }
      : null
  }
}

export function normalizeStatusSummary(statusSummary = {}) {
  const source = object(statusSummary)
  const urgent = object(source.urgentNextAction)
  return {
    statusDistribution: array(source.statusDistribution).map((item) => ({
      code: text(item.code),
      label: text(item.label, '待确认'),
      count: count(item.count),
      tone: text(item.tone, 'muted')
    })),
    urgentNextAction: Object.keys(urgent).length
      ? {
          code: text(urgent.code),
          label: text(urgent.label),
          count: count(urgent.count),
          priority: count(urgent.priority)
        }
      : null,
    riskCount: count(source.riskCount),
    overdueCount: count(source.overdueCount)
  }
}

export function normalizeProject(project = {}) {
  const source = object(project)
  return {
    ...counts(source),
    projectKey: text(source.projectKey),
    moldNo: text(source.moldNo, '未关联模具'),
    projectName: text(source.projectName),
    statusSummary: normalizeStatusSummary(source.statusSummary),
    updatedAt: text(source.updatedAt)
  }
}

export function normalizeDesignOrder(designOrder = {}) {
  const source = object(designOrder)
  return {
    ...counts(source),
    designOrderKey: text(source.designOrderKey),
    requestNo: text(source.requestNo),
    designOrderName: text(source.designOrderName, text(source.requestNo, '未关联设计订单')),
    statusSummary: normalizeStatusSummary(source.statusSummary),
    updatedAt: text(source.updatedAt)
  }
}

export function normalizeOrderSummary(order = {}) {
  const source = object(order)
  const payload = object(source.payload)
  const statusSources = object(source.statusSources ?? source.status_sources)
  const buyerTask = object(source.buyerTask ?? source.buyer_task ?? payload.buyerTask ?? payload.buyer_task ?? statusSources.buyerTask ?? statusSources.buyer_task)
  const first = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== '')
  const statusCode = text(source.workbenchStatusCode ?? source.workbench_status_code)
  const status = normalizeStatus(source.status || (statusCode
    ? {
        code: statusCode,
        label: text(source.workbenchStatusLabel ?? source.workbench_status_label, statusCode),
        tone: statusCode === 'pending_split' ? 'pending' : 'muted'
      }
    : {}))
  const claimStatus = text(first(source.claimStatus, source.claim_status, buyerTask.claimStatus, buyerTask.claim_status, payload.claimStatus, payload.claim_status)).toLowerCase()
  return {
    purchaseOrderKey: text(source.purchaseOrderKey),
    purchaseOrderId: text(source.purchaseOrderId),
    purchaseOrderNo: text(source.purchaseOrderNo, '待生成采购订单'),
    supplierName: text(source.supplierName),
    materialGroupCount: count(source.materialGroupCount),
    materialDetailCount: count(source.materialDetailCount),
    deliveryDate: text(source.deliveryDate),
    amount: source.amount ?? null,
    status,
    requestId: text(first(source.requestId, source.request_id, buyerTask.requestId, buyerTask.request_id, payload.requestId, payload.request_id)),
    requestNo: text(first(source.requestNo, source.request_no, buyerTask.requestNo, buyerTask.request_no, payload.requestNo, payload.request_no)),
    claimStatus,
    claimVersion: count(first(source.claimVersion, source.claim_version, buyerTask.claimVersion, buyerTask.claim_version, payload.claimVersion, payload.claim_version)),
    canClaim: boolean(first(source.canClaim, source.can_claim, buyerTask.canClaim, buyerTask.can_claim, payload.canClaim, payload.can_claim)),
    canProcess: boolean(first(source.canProcess, source.can_process, buyerTask.canProcess, buyerTask.can_process, payload.canProcess, payload.can_process)),
    updatedAt: text(source.updatedAt)
  }
}

export function normalizeSummaryResponse(response = {}) {
  const source = object(response)
  const page = object(source.page)
  return {
    summary: counts(object(source.summary)),
    projects: array(source.projects).map(normalizeProject).filter((item) => item.projectKey),
    page: {
      pageNum: Math.max(count(page.pageNum), 1),
      pageSize: Math.max(count(page.pageSize), 1),
      total: count(page.total),
      hasMore: page.hasMore === true
    },
    version: text(source.version)
  }
}

export function normalizeDetailTabResponse(tab, response = {}) {
  const source = object(response)
  if (tab === 'details') {
    return {
      materialGroups: array(source.materialGroups).map((group) => ({
        ...group,
        materialGroupKey: text(group.materialGroupKey),
        materialCategoryLabel: text(group.materialCategoryLabel, '未分类'),
        details: array(group.details)
      })),
      materialDetailCount: count(source.materialDetailCount)
    }
  }
  if (tab === 'quotes') {
    return {
      candidateSuppliers: array(source.candidateSuppliers),
      assignments: array(source.assignments),
      dispatches: array(source.dispatches),
      actions: Array.isArray(source.actions) ? source.actions.map((item) => text(item)).filter(Boolean) : []
    }
  }
  return {
    deliveryDate: text(source.deliveryDate),
    promisedDeliveryDate: text(source.promisedDeliveryDate),
    requiredDeliveryDate: text(source.requiredDeliveryDate),
    progress: object(source.progress),
    deliveries: array(source.deliveries),
    shipments: array(source.shipments)
  }
}

export function normalizeDesignOrdersResponse(response = {}) {
  const source = object(response)
  return {
    projectKey: text(source.projectKey),
    designOrders: array(source.designOrders).map(normalizeDesignOrder).filter((item) => item.designOrderKey),
    version: text(source.version)
  }
}

export function normalizeOrdersResponse(response = {}) {
  const source = object(response)
  return {
    projectKey: text(source.projectKey),
    designOrderKey: text(source.designOrderKey),
    orders: array(source.orders).map(normalizeOrderSummary).filter((item) => item.purchaseOrderKey),
    version: text(source.version)
  }
}

export { COUNT_FIELDS }
