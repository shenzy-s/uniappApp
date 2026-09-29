function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function isStockPrepareSheetType(values = {}) {
  const sheetType = firstText(values.sheetType, values.sheet_type, values.sheetTypeLabel, values.sheet_type_label).toLowerCase()
  return ['stock_prepare', 'stock-prepare', '备料', '备料清单'].includes(sheetType)
}

export function designApprovalErpOrderType(type) {
  return firstText(type) === 'new_model' ? 'new_model' : 'repair_other'
}

// 对齐网页端 DesignApprovalLaunchDrawer：业务类型以上传结果为准，只展示不再提供新模/改模切换
export function designApprovalBusinessLabel(type, stockPrepare = false) {
  if (stockPrepare) return '备料清单'
  return designApprovalErpOrderType(type) === 'new_model' ? '新模' : '修模改模'
}

export function parsedDesignImportOrderType(values = {}) {
  const source = record(values)
  return firstText(source.designOrderType, source.design_order_type)
}

export function parsedDesignImportOrderSubType(values = {}) {
  const source = record(values)
  return firstText(source.designOrderSubType, source.design_order_sub_type)
}

export function effectiveDesignImportOrderType(values = {}, selectedApprovalType = 'new_model') {
  const parsedType = parsedDesignImportOrderType(values)
  return designApprovalErpOrderType(parsedType || selectedApprovalType)
}

export function designApprovalSelectionType(values = {}) {
  const parsedType = parsedDesignImportOrderType(values)
  const parsedSubType = parsedDesignImportOrderSubType(values)
  if (isStockPrepareSheetType(values)) return 'repair_other'
  return (parsedType && designApprovalErpOrderType(parsedType) === 'repair_other')
    || parsedSubType === 'repair_model'
    || parsedSubType === 'change_model'
    ? 'repair_other'
    : 'new_model'
}

export function designApprovalTypeConflictsWithParsed(values = {}, candidateType = '') {
  if (isStockPrepareSheetType(values)) return designApprovalErpOrderType(candidateType) !== 'repair_other'
  const parsedType = parsedDesignImportOrderType(values)
  if (!parsedType) return false
  return designApprovalErpOrderType(candidateType) !== designApprovalErpOrderType(parsedType)
}
