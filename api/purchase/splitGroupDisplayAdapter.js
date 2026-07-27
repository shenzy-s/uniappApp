function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function records(value) {
  return Array.isArray(value) ? value.map(record).filter((item) => Object.keys(item).length) : []
}

function stringList(value) {
  if (Array.isArray(value)) return value.map((item) => firstText(item)).filter(Boolean)
  return firstText(value)
    .split(/[、,，;；/]/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function unique(values) {
  return [...new Set(values.filter(Boolean))]
}

function categoryLabel(value) {
  const text = firstText(value)
  const normalized = text.toLowerCase()
  if (['hardware', 'hardware_standard'].includes(normalized)) return '标准五金'
  if (['steel', 'steel_plate', 'raw_material'].includes(normalized)) return '钢料'
  return text
}

function supplierRecords(group = {}) {
  return [
    ...records(group.suppliers),
    ...records(group.candidateSuppliers),
    ...records(group.candidate_suppliers)
  ]
}

function supplierDisplayNames(group = {}) {
  const explicitShortNames = unique([
    firstText(group.supplierShortName, group.supplier_short_name, group.partnerShortName, group.partner_short_name),
    ...stringList(group.supplierShortNames || group.supplier_short_names),
    ...stringList(group.candidateSupplierShortNames || group.candidate_supplier_short_names)
  ])
  const recordNames = unique(supplierRecords(group).map((supplier) => firstText(
    supplier.supplierShortName,
    supplier.supplier_short_name,
    supplier.partnerShortName,
    supplier.partner_short_name,
    supplier.supplierName,
    supplier.supplier_name,
    supplier.partnerName,
    supplier.partner_name,
    supplier.name
  )))
  if (explicitShortNames.length || recordNames.length) return unique([...explicitShortNames, ...recordNames])
  return unique([
    firstText(group.supplierName, group.supplier_name),
    ...stringList(group.supplierNames || group.supplier_names),
    ...stringList(group.candidateSupplierNames || group.candidate_supplier_names),
    ...stringList(group.candidateSupplierSummary || group.candidate_supplier_summary)
  ])
}

export function splitGroupDisplayName(group = {}, index = 0) {
  const originType = firstText(group.originType, group.origin_type).toLowerCase()
  const maintainedName = firstText(group.groupName, group.group_name, group.name)
  if (originType === 'manual_temporary' && maintainedName) return maintainedName

  const category = categoryLabel(firstText(group.categoryName, group.category_name))
  const genericCategories = new Set(['五金', '钢料', '其他业务分组'])
  const categoryLooksLikeSupplierSummary = Boolean(category && /公司|有限责任|股份|集团|[\/、]/.test(category))
  if (category && !genericCategories.has(category) && !categoryLooksLikeSupplierSummary) return category

  const suppliers = supplierDisplayNames(group)
  if (suppliers.length) return suppliers.join(' / ')
  if (category) return category

  const fallback = categoryLabel(firstText(maintainedName, group.groupNo, group.group_no))
  return fallback.replace(/\s*[\/、]\s*/g, ' / ') || `拆单分组 ${index + 1}`
}

export function splitGroupPriceStatus(group = {}) {
  const status = firstText(group.priceStatus, group.price_status).toLowerCase()
  if (status === 'priced') return { key: 'priced', label: '已有价' }
  if (status === 'unpriced') return { key: 'unpriced', label: '未定价' }
  const label = firstText(group.priceStatusLabel, group.price_status_label)
  if (['有价格', '已有价'].includes(label)) return { key: 'priced', label: '已有价' }
  if (['无价格', '未定价'].includes(label)) return { key: 'unpriced', label: '未定价' }
  return null
}
