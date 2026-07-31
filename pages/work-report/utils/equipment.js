export const EQUIPMENT_STATUS_OPTIONS = [
  { label: '正常', value: 1, tagClass: 'status-tag status-normal' },
  { label: '维护中', value: 2, tagClass: 'status-tag status-maintain' },
  { label: '停用', value: 3, tagClass: 'status-tag status-stop' }
]

function toText(value) {
  if (value == null) {
    return ''
  }
  return String(value).trim()
}

function toNullableText(value) {
  const next = toText(value)
  return next.length > 0 ? next : ''
}

function toNumber(value, fallback = undefined) {
  if (value === '' || value == null) {
    return fallback
  }
  const next = Number(value)
  return Number.isNaN(next) ? fallback : next
}

function toArray(value) {
  if (Array.isArray(value)) {
    return [...new Set(
      value
        .map((item) => {
          if (item != null && typeof item === 'object') {
            return item.value ?? item.operationNo ?? item.operation_no ?? item.name ?? item.label
          }
          return item
        })
        .filter((item) => toText(item).length > 0)
        .map((item) => toText(item))
    )]
  }
  if (typeof value === 'string') {
    return [...new Set(
      value
        .split(/[,\uff0c\u3001]/)
        .map((item) => item.trim())
        .filter(Boolean)
    )]
  }
  return []
}

export function createEquipmentQuery() {
  return {
    equipmentCode: '',
    equipmentName: '',
    category: '',
    status: ''
  }
}

export function createEquipmentForm() {
  return {
    id: '',
    equipmentCode: '',
    category: '',
    equipmentName: '',
    productionCapacity: '',
    brand: '',
    systemSoftware: '',
    travelRange: '',
    model: '',
    department: '',
    status: 1,
    commissionYearMonth: '',
    machiningAccuracy: '',
    machiningRange: '',
    supportedProcessTypes: [],
    supportedProcessLabels: [],
    supportedProcessDisplay: '',
    remark: ''
  }
}

export function normalizeEquipment(source = {}) {
  const supportedProcessTypes = toArray(source.supportedProcessTypes ?? source.supported_process_types)
  const supportedProcessLabels = toArray(source.supportedProcessLabels ?? source.supported_process_labels)
  const supportedProcessDisplay = toNullableText(source.supportedProcessDisplay ?? source.supported_process_display)

  return {
    id: toNullableText(source.id ?? source.name ?? source.equipmentCode ?? source.equipment_code),
    equipmentCode: toNullableText(source.equipmentCode ?? source.equipment_code),
    category: toNullableText(source.category),
    equipmentName: toNullableText(source.equipmentName ?? source.equipment_name),
    productionCapacity: toNullableText(source.productionCapacity ?? source.production_capacity),
    brand: toNullableText(source.brand),
    systemSoftware: toNullableText(source.systemSoftware ?? source.system_software),
    travelRange: toNullableText(source.travelRange ?? source.travel_range),
    model: toNullableText(source.model),
    department: toNullableText(source.department),
    status: toNumber(source.status, 1),
    commissionYearMonth: toNullableText(source.commissionYearMonth ?? source.commission_year_month),
    machiningAccuracy: toNullableText(source.machiningAccuracy ?? source.machining_accuracy),
    machiningRange: toNullableText(source.machiningRange ?? source.machining_range),
    supportedProcessTypes,
    supportedProcessLabels,
    supportedProcessDisplay,
    remark: toNullableText(source.remark)
  }
}

export function buildEquipmentPayload(form) {
  return {
    id: toNullableText(form.id) || undefined,
    equipmentCode: toNullableText(form.equipmentCode) || undefined,
    category: toNullableText(form.category) || undefined,
    equipmentName: toNullableText(form.equipmentName) || undefined,
    productionCapacity: toNullableText(form.productionCapacity) || undefined,
    brand: toNullableText(form.brand) || undefined,
    systemSoftware: toNullableText(form.systemSoftware) || undefined,
    travelRange: toNullableText(form.travelRange) || undefined,
    model: toNullableText(form.model) || undefined,
    department: toNullableText(form.department) || undefined,
    status: toNumber(form.status, 1),
    commissionYearMonth: toNullableText(form.commissionYearMonth) || undefined,
    machiningAccuracy: toNullableText(form.machiningAccuracy) || undefined,
    machiningRange: toNullableText(form.machiningRange) || undefined,
    supportedProcessTypes: toArray(form.supportedProcessTypes),
    remark: toNullableText(form.remark) || undefined
  }
}

export function getEquipmentStatusLabel(status) {
  const matched = EQUIPMENT_STATUS_OPTIONS.find((item) => item.value === Number(status))
  return matched ? matched.label : '未知'
}

export function getEquipmentStatusClass(status) {
  const matched = EQUIPMENT_STATUS_OPTIONS.find((item) => item.value === Number(status))
  return matched ? matched.tagClass : 'status-tag status-unknown'
}

export function getEquipmentProcessText(item) {
  const display = toNullableText(item.supportedProcessDisplay)
  if (display.length > 0) {
    return display
  }

  if (item.supportedProcessLabels != null && item.supportedProcessLabels.length > 0) {
    return item.supportedProcessLabels.join('、')
  }

  if (item.supportedProcessTypes != null && item.supportedProcessTypes.length > 0) {
    return item.supportedProcessTypes.join('、')
  }

  return '-'
}
