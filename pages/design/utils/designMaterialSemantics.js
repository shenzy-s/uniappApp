// Material presentation rules used only by the design subpackage.
const STEEL_CATEGORY_ALIASES = new Set([
  'steel',
  'steel_plate',
  'raw_material',
  'steel_material',
  '钢料',
  '钢材',
  '原材料',
  '钢料单',
  '钢料清单'
])

const HARDWARE_CATEGORY_ALIASES = new Set([
  'hardware',
  'hardware_standard',
  'hardware_material',
  '五金',
  '标准件',
  '标准五金',
  '五金单',
  '五金清单'
])

const MIXED_CATEGORY_ALIASES = new Set([
  'mixed',
  'mixed_material',
  'multi_purchase',
  'steel_hardware',
  'steel+hardware',
  'steel/hardware',
  '钢料+五金',
  '五金+钢料',
  '钢料/五金',
  '五金/钢料',
  '钢料和五金',
  '五金和钢料',
  '混合',
  '混合料',
  '混合单'
])

const CATEGORY_KEYS = [
  'materialCategory',
  'material_category',
  'materialCategoryLabel',
  'material_category_label',
  'materialType',
  'material_type',
  'materialShape',
  'material_shape',
  'category',
  'categoryCode',
  'category_code',
  'typeLabel',
  'type_label'
]

const MATERIAL_TYPE_KEYS = [
  'materialType',
  'material_type',
  'materialShape',
  'material_shape',
  'attachedOrderMaterialShape',
  'attached_order_material_shape'
]

function textValue(value) {
  return value == null ? '' : String(value).trim()
}

function normalizedCategoryValue(value) {
  const normalized = textValue(value)
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/＋/g, '+')
    .replace(/／/g, '/')
  if (MIXED_CATEGORY_ALIASES.has(normalized) || /mixed|multi[_+/-]?purchase|steel.*hardware|hardware.*steel|钢料.*五金|五金.*钢料/.test(normalized)) return 'mixed'
  if (STEEL_CATEGORY_ALIASES.has(normalized) || /steel|钢料|钢材|原材料/.test(normalized)) return 'steel'
  if (HARDWARE_CATEGORY_ALIASES.has(normalized) || /hardware|五金|标准件/.test(normalized)) return 'hardware'
  return ''
}

function sourceValues(source, keys) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) return [source]
  return keys.map((key) => source[key])
}

export function normalizeMaterialCategory(source = {}) {
  const categories = new Set()
  for (const value of sourceValues(source, CATEGORY_KEYS)) {
    const category = normalizedCategoryValue(value)
    if (category === 'mixed') return 'mixed'
    if (category) categories.add(category)
  }
  if (categories.size > 1) return 'mixed'
  return categories.values().next().value || ''
}

export function resolveMaterialCollectionCategory(items = [], source = {}) {
  const rows = Array.isArray(items) ? items : []
  const sourceCategory = normalizeMaterialCategory(source)
  const rowCategories = rows.map(normalizeMaterialCategory)

  if (sourceCategory === 'mixed' || rowCategories.includes('mixed')) return 'mixed'
  // An unknown row must never make a collection look like an all-steel order.
  // Keep the conservative mixed layout so a drawing resource remains visible.
  if (rows.length && rowCategories.some((category) => !category)) return 'mixed'

  const categories = new Set(rowCategories.filter(Boolean))
  if (sourceCategory) categories.add(sourceCategory)
  if (categories.size > 1) return 'mixed'
  return categories.values().next().value || ''
}

export function materialTypeDisplay(source = {}) {
  const rawType = sourceValues(source, MATERIAL_TYPE_KEYS)
    .map(textValue)
    .find(Boolean) || ''
  return rawType === '圆环' ? '圆环料' : rawType
}

export function shouldShowMaterialDrawing(category = '', access = {}) {
  return category !== 'steel' && Boolean(access.canPreview || access.canDownload || access.hasStatus)
}
