function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export function designApprovalErpOrderType(type) {
  return firstText(type) === 'new_model' ? 'new_model' : 'repair_other'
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

export function designApprovalTypeConflictsWithParsed(values = {}, candidateType = '') {
  const parsedType = parsedDesignImportOrderType(values)
  if (!parsedType) return false
  if (designApprovalErpOrderType(candidateType) !== designApprovalErpOrderType(parsedType)) return true

  const parsedSubType = parsedDesignImportOrderSubType(values)
  return Boolean(parsedSubType && parsedSubType !== candidateType)
}
