function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export const DESIGN_APPROVAL_TYPE_OPTIONS = Object.freeze([
  { label: '新模', value: 'new_model', description: '新模设计审批' },
  { label: '改模', value: 'repair_other', description: '设计改模审批' }
])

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

export function designApprovalSelectionType(values = {}) {
  const parsedType = parsedDesignImportOrderType(values)
  const parsedSubType = parsedDesignImportOrderSubType(values)
  return (parsedType && designApprovalErpOrderType(parsedType) === 'repair_other')
    || parsedSubType === 'repair_model'
    || parsedSubType === 'change_model'
    ? 'repair_other'
    : 'new_model'
}

export function designApprovalTypeConflictsWithParsed(values = {}, candidateType = '') {
  const parsedType = parsedDesignImportOrderType(values)
  if (!parsedType) return false
  return designApprovalErpOrderType(candidateType) !== designApprovalErpOrderType(parsedType)
}
