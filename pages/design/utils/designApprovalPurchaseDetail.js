export const DESIGN_APPROVAL_PURCHASE_PAGE_SIZE = 60

const NESTED_SOURCE_KEYS = [
  'data',
  'payload',
  'result',
  'detail',
  'approvalState',
  'approval_state',
  'businessData',
  'business_data',
  'request',
  'requestInfo',
  'request_info',
  'task',
  'taskInfo',
  'task_info',
  'selected',
  'values',
  'workflow',
  'progress',
  'instance',
  'processInstance',
  'process_instance'
]

const DESIGN_APPROVAL_NODE_CODES = new Set([
  'DESIGN_MANAGER_APPROVAL',
  'MOLD_MANAGER_APPROVAL'
])

const PURCHASE_DETAIL_LIST_KEYS = [
  'items',
  'details',
  'materialItems',
  'material_items',
  'materialRows',
  'material_rows',
  'previewRows',
  'preview_rows',
  'pendingDetails',
  'pending_details',
  'outsourceItems',
  'outsource_items',
  'rows'
]

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function text(value) {
  return value == null ? '' : String(value).trim()
}

function numericId(value) {
  const normalized = text(value)
  return /^\d+$/.test(normalized) && Number(normalized) > 0 ? normalized : ''
}

function firstDefined(source, keys, fallback = undefined) {
  for (const key of keys) {
    if (source[key] !== undefined && source[key] !== null) return source[key]
  }
  return fallback
}

function firstText(source, keys) {
  for (const key of keys) {
    const value = text(source[key])
    if (value) return value
  }
  return ''
}

function booleanValue(value) {
  if (typeof value === 'boolean') return value
  if (value === 1 || value === '1' || text(value).toLowerCase() === 'true') return true
  if (value === 0 || value === '0' || text(value).toLowerCase() === 'false') return false
  return null
}

function collectSources(...inputs) {
  const queue = inputs.flat().filter(isRecord)
  const sources = []
  const visited = new Set()
  while (queue.length) {
    const source = queue.shift()
    if (!isRecord(source) || visited.has(source)) continue
    visited.add(source)
    sources.push(source)
    NESTED_SOURCE_KEYS.forEach((key) => {
      if (isRecord(source[key])) queue.push(source[key])
    })
  }
  return sources
}

function valueFromSources(sources, keys, normalizer = text) {
  for (const source of sources) {
    for (const key of keys) {
      const value = normalizer(source[key])
      if (value) return value
    }
  }
  return ''
}

function definedValueFromSources(sources, keys) {
  for (const source of sources) {
    for (const key of keys) {
      if (source[key] !== undefined && source[key] !== null) return source[key]
    }
  }
  return undefined
}

function routeContext(input = {}) {
  const sources = collectSources(input)
  const businessType = valueFromSources(sources, ['businessType', 'business_type']).toLowerCase()
  const nodeCode = valueFromSources(sources, [
    'nodeCode',
    'node_code',
    'currentNodeCode',
    'current_node_code',
    'currentApprovalNodeCode',
    'current_approval_node_code'
  ]).toUpperCase()
  const nodeName = valueFromSources(sources, [
    'nodeName',
    'node_name',
    'currentNodeName',
    'current_node_name'
  ])
  const taskId = valueFromSources(sources, ['taskId', 'task_id', 'todoId', 'todo_id'])
  const businessId = valueFromSources(sources, [
    'businessId',
    'business_id',
    'requestId',
    'request_id',
    'designOrderId',
    'design_order_id'
  ], numericId)
  const explicitBusinessType = Boolean(businessType)
  const isDesignOrder = businessType === 'design_order'
    || (!explicitBusinessType && DESIGN_APPROVAL_NODE_CODES.has(nodeCode))
  return {
    taskId,
    businessId,
    businessType,
    nodeCode,
    nodeName,
    instanceId: valueFromSources(sources, ['instanceId', 'instance_id', 'processInstanceId', 'process_instance_id']),
    processCode: valueFromSources(sources, ['processCode', 'process_code', 'templateCode', 'template_code']),
    businessNo: valueFromSources(sources, ['businessNo', 'business_no', 'requestNo', 'request_no', 'orderNo', 'order_no']),
    isDesignOrder,
    hasTarget: Boolean(taskId || businessId)
  }
}

export function normalizeDesignApprovalRouteContext(input = {}) {
  return routeContext(input)
}

export function resolveDesignApprovalPurchaseContext(...inputs) {
  return routeContext(inputs)
}

export function isDesignApprovalVersionRequired(roleKey = '', ...inputs) {
  const context = routeContext(inputs)
  return text(roleKey).toLowerCase() === 'design_manager' && context.isDesignOrder
}

export function findDesignApprovalRouteRow(rows = [], input = {}) {
  const target = routeContext(input)
  const candidates = Array.isArray(rows) ? rows.filter(isRecord) : []
  if (target.taskId) {
    const taskMatch = candidates.find((row) => routeContext(row).taskId === target.taskId)
    if (taskMatch) return taskMatch
  }
  if (!target.businessId) return null
  const businessMatches = candidates.filter((row) => routeContext(row).businessId === target.businessId)
  if (target.nodeCode) {
    const nodeMatch = businessMatches.find((row) => {
      const nodeCode = routeContext(row).nodeCode
      return !nodeCode || nodeCode === target.nodeCode
    })
    if (nodeMatch) return nodeMatch
  }
  return businessMatches[0] || null
}

export function buildDesignApprovalRouteRow(input = {}) {
  const context = routeContext(input)
  if (!context.hasTarget) return null
  return {
    taskId: context.taskId,
    businessId: context.businessId,
    requestId: context.businessId,
    businessNo: context.businessNo,
    requestNo: context.businessNo,
    businessType: context.businessType || (context.isDesignOrder ? 'design_order' : ''),
    nodeCode: context.nodeCode,
    instanceId: context.instanceId,
    processCode: context.processCode,
    approvalStatus: 'design_pending',
    canDesignApprove: true,
    title: '设计订单审批'
  }
}

function looksLikeDesignOrderDetail(source) {
  if (!isRecord(source) || !Object.keys(source).length) return false
  return Array.isArray(source.items)
    || Array.isArray(source.details)
    || Array.isArray(source.materialRows)
    || Array.isArray(source.material_items)
    || Array.isArray(source.material_rows)
    || Array.isArray(source.previewRows)
    || Array.isArray(source.preview_rows)
    || Array.isArray(source.pendingDetails)
    || Array.isArray(source.pending_details)
    || Array.isArray(source.outsourceItems)
    || Array.isArray(source.outsource_items)
    || Boolean(firstText(source, [
      'requestId',
      'request_id',
      'businessId',
      'business_id',
      'orderNo',
      'order_no',
      'moldNo',
      'mold_no',
      'approvalVersion',
      'approval_version'
    ]))
}

export function unwrapDesignApprovalPurchaseDetail(response = {}) {
  const sources = collectSources(response)
  return sources.find((source) => detailItems(source).length)
    || sources.find(looksLikeDesignOrderDetail)
    || null
}

function detailItems(source) {
  const candidates = [
    source.items,
    source.details,
    source.materialItems,
    source.material_items,
    source.materialRows,
    source.material_rows,
    source.previewRows,
    source.preview_rows,
    source.pendingDetails,
    source.pending_details,
    source.outsourceItems,
    source.outsource_items,
    source.rows
  ]
  return candidates.find(Array.isArray) || []
}

export function designApprovalPurchaseRowKey(row = {}, index = 0, businessId = '') {
  const detailId = firstText(row, ['id', 'detailId', 'detail_id'])
  if (detailId) return `detail:${detailId}`
  const draftId = firstText(row, ['draftId', 'draft_id']) || text(businessId)
  const seq = firstText(row, ['seq', 'lineNo', 'line_no', 'rowIndex', 'row_index'])
  if (booleanValue(firstDefined(row, ['isDraftItem', 'is_draft_item'])) === true && draftId && seq) {
    return `draft:${draftId}:${seq}`
  }
  const materialNo = firstText(row, ['materialNo', 'material_no', 'itemCode', 'item_code', 'code'])
  const stableSeq = seq || String(Number(index) + 1)
  return `line:${text(businessId) || 'unknown'}:${stableSeq}:${materialNo || 'material'}`
}

function normalizeItem(item = {}, index = 0, businessId = '') {
  const normalized = {
    ...item,
    id: firstDefined(item, ['id', 'detailId', 'detail_id', 'requestDetailId', 'request_detail_id']),
    detailId: firstDefined(item, ['detailId', 'detail_id', 'requestDetailId', 'request_detail_id', 'id']),
    seq: firstDefined(item, ['seq', 'lineNo', 'line_no', 'rowIndex', 'row_index'], index + 1),
    materialNo: firstText(item, ['materialNo', 'material_no', 'itemCode', 'item_code', 'code']),
    materialName: firstText(item, ['materialName', 'material_name', 'itemName', 'item_name', 'name']),
    materialMark: firstText(item, ['materialMark', 'material_mark', 'material', 'steelGrade', 'steel_grade']),
    specification: firstText(item, ['specification', 'spec', 'specRaw', 'spec_raw']),
    attachedOrderMaterialShape: firstText(item, ['attachedOrderMaterialShape', 'attached_order_material_shape']),
    materialCategory: firstText(item, ['materialCategory', 'material_category']),
    materialCategoryLabel: firstText(item, ['materialCategoryLabel', 'material_category_label']),
    materialType: firstText(item, ['materialType', 'material_type']),
    materialShape: firstText(item, ['materialShape', 'material_shape']),
    quantity: firstDefined(item, ['quantity', 'qty', 'num'], 0),
    unit: firstText(item, ['unit', 'unitName', 'unit_name']),
    drawingStatus: firstText(item, ['drawingStatus', 'drawing_status']),
    drawingStatusLabel: firstText(item, ['drawingStatusLabel', 'drawing_status_label']),
    drawingSource: firstText(item, ['drawingSource', 'drawing_source']),
    drawingAccessStatus: firstText(item, ['drawingAccessStatus', 'drawing_access_status']),
    drawingPreviewUrl: firstText(item, ['drawingPreviewUrl', 'drawing_preview_url']),
    drawingDownloadUrl: firstText(item, ['drawingDownloadUrl', 'drawing_download_url']),
    drawingFileName: firstText(item, ['drawingFileName', 'drawing_file_name']),
    statusLabel: firstText(item, ['statusLabel', 'status_label', 'status']),
    supplierName: firstText(item, ['supplierName', 'supplier_name']),
    modifyReason: firstText(item, ['modifyReason', 'modify_reason', 'changeReason', 'change_reason']),
    editable: booleanValue(firstDefined(item, ['editable', 'isEditable', 'is_editable', 'canEdit', 'can_edit'])),
    editBlockedReason: firstText(item, ['editBlockedReason', 'edit_blocked_reason']),
    requestStageCode: firstText(item, ['requestStageCode', 'request_stage_code', 'currentStageCode', 'current_stage_code']),
    scrapMatchAvailable: booleanValue(firstDefined(item, ['scrapMatchAvailable', 'scrap_match_available'])),
    scrapMatchSummary: firstText(item, ['scrapMatchSummary', 'scrap_match_summary']),
    scrapMatchCandidates: firstDefined(item, ['scrapMatchCandidates', 'scrap_match_candidates'], []),
    scrapDecision: firstText(item, ['scrapDecision', 'scrap_decision']),
    scrapDecisionStatus: firstText(item, ['scrapDecisionStatus', 'scrap_decision_status']),
    scrapDecisionLabel: firstText(item, ['scrapDecisionLabel', 'scrap_decision_label']),
    scrapInventoryId: firstDefined(item, ['scrapInventoryId', 'scrap_inventory_id']),
    scrapReservedQuantity: firstDefined(item, ['scrapReservedQuantity', 'scrap_reserved_quantity'], 0),
    purchaseQuantityAfterDeduction: firstDefined(item, ['purchaseQuantityAfterDeduction', 'purchase_quantity_after_deduction']),
    isDraftItem: booleanValue(firstDefined(item, ['isDraftItem', 'is_draft_item'])) === true,
    detailVersion: firstText(item, ['detailVersion', 'detail_version'])
  }
  normalized.__approvalRowKey = designApprovalPurchaseRowKey(normalized, index, businessId)
  return normalized
}

export function normalizeDesignApprovalPurchaseDetail(response = {}, expectedBusinessId = '') {
  const source = unwrapDesignApprovalPurchaseDetail(response)
  if (!source) return null
  const sources = collectSources(response)
  const returnedId = valueFromSources(sources, [
    'requestId',
    'request_id',
    'businessId',
    'business_id'
  ], numericId)
  const businessId = numericId(expectedBusinessId) || returnedId
  if (numericId(expectedBusinessId) && returnedId && returnedId !== numericId(expectedBusinessId)) return null
  const rows = detailItems(source)
  if (!rows.length) return null
  const keyCounts = new Map()
  const items = rows.map((item, index) => {
    const normalized = normalizeItem(isRecord(item) ? item : {}, index, businessId)
    const baseKey = normalized.__approvalRowKey
    const occurrence = (keyCounts.get(baseKey) || 0) + 1
    keyCounts.set(baseKey, occurrence)
    if (occurrence > 1) normalized.__approvalRowKey = `${baseKey}:duplicate-${occurrence}`
    return normalized
  })
  return {
    ...source,
    requestId: returnedId || businessId,
    businessId: businessId || returnedId,
    requestNo: valueFromSources(sources, ['requestNo', 'request_no', 'businessNo', 'business_no', 'orderNo', 'order_no']),
    orderNo: valueFromSources(sources, ['orderNo', 'order_no', 'requestNo', 'request_no']),
    moldNo: valueFromSources(sources, ['moldNo', 'mold_no', 'moldCode', 'mold_code']),
    approvalVersion: valueFromSources(sources, ['approvalVersion', 'approval_version']),
    currentStageCode: valueFromSources(sources, ['currentStageCode', 'current_stage_code']),
    scrapDecisionEditable: booleanValue(definedValueFromSources(sources, ['scrapDecisionEditable', 'scrap_decision_editable'])),
    scrapDecisionBlockedReason: valueFromSources(sources, ['scrapDecisionBlockedReason', 'scrap_decision_blocked_reason']),
    items
  }
}

function widgetSectionRows(section = {}) {
  return [section.rows, section.data, section.items, section.details].find(Array.isArray) || []
}

function widgetSectionColumns(section = {}) {
  return Array.isArray(section.columns) ? section.columns : []
}

function widgetSectionIsWorkflow(section = {}) {
  const title = firstText(section, ['title', 'name', 'label']).toLowerCase()
  return /(审批|流程|节点|记录|progress|workflow|record|node)/i.test(title)
}

function widgetSectionIsMaterial(section = {}) {
  if (!isRecord(section) || widgetSectionIsWorkflow(section)) return false
  const title = firstText(section, ['title', 'name', 'label'])
  if (/(物料明细|明细预览|采购明细|委外明细|委外报价)/.test(title)) return true
  const keys = new Set(widgetSectionColumns(section)
    .map((column) => firstText(column, ['key', 'prop']).replace(/[_-]/g, '').toLowerCase())
    .filter(Boolean))
  return ['materialno', 'materialname', 'specification', 'quantity'].filter((key) => keys.has(key)).length >= 3
}

function widgetSources(widget = {}) {
  const root = isRecord(widget) ? widget : {}
  const sources = collectSources(root)
  const nested = sources.flatMap((source) => [
    source.detailWidget,
    source.detail_widget,
    source.widget,
    source.uiWidget,
    source.ui_widget
  ].filter(isRecord))
  return collectSources(root, nested)
}

/** Extracts only material rows from the same approval response's display widget. */
export function normalizeDesignApprovalWidgetPurchaseDetail(widget = {}, expected = {}) {
  const root = isRecord(widget) ? widget : {}
  const sources = widgetSources(root)
  const expectedId = numericId(isRecord(expected) ? firstDefined(expected, ['businessId', 'business_id', 'requestId', 'request_id']) : expected)
  const expectedNo = text(isRecord(expected) ? firstText(expected, ['requestNo', 'request_no', 'businessNo', 'business_no', 'orderNo', 'order_no']) : '')
  const returnedId = valueFromSources(sources, ['requestId', 'request_id', 'businessId', 'business_id'], numericId)
  const returnedNo = valueFromSources(sources, ['requestNo', 'request_no', 'businessNo', 'business_no', 'orderNo', 'order_no'])
  if (expectedId && returnedId && expectedId !== returnedId) return null
  if (expectedNo && returnedNo && expectedNo !== returnedNo) return null
  const sections = sources.flatMap((source) => Array.isArray(source.sections) ? source.sections : [])
  const rows = sections.filter(widgetSectionIsMaterial).flatMap(widgetSectionRows)
  if (!rows.length) return null
  return normalizeDesignApprovalPurchaseDetail({
    requestId: returnedId || expectedId,
    businessId: returnedId || expectedId,
    requestNo: returnedNo || expectedNo,
    items: rows
  }, expectedId)
}

export function mergeRefreshedDesignApprovalDetail(currentDetail = {}, nextDetail = {}) {
  const current = isRecord(currentDetail) ? currentDetail : {}
  const incoming = isRecord(nextDetail) ? nextDetail : {}
  const merged = { ...current, ...incoming }
  PURCHASE_DETAIL_LIST_KEYS.forEach((key) => {
    if (Array.isArray(current[key]) && current[key].length
      && (incoming[key] === undefined || incoming[key] === null)) {
      merged[key] = current[key]
    }
  })
  return merged
}

export function paginateDesignApprovalPurchaseRows(rows = [], page = 1, pageSize = DESIGN_APPROVAL_PURCHASE_PAGE_SIZE) {
  const safeRows = Array.isArray(rows) ? rows : []
  const safePage = Math.max(1, Number(page) || 1)
  const safePageSize = Math.max(1, Number(pageSize) || DESIGN_APPROVAL_PURCHASE_PAGE_SIZE)
  return safeRows.slice(0, safePage * safePageSize)
}
