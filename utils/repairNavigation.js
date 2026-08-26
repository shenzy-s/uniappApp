export const REPAIR_ENTRY_TYPE = Object.freeze({
  QUALITY: 'quality_dispatch',
  STANDARD: 'repair_order',
})

export const REPAIR_MOBILE_PATH = Object.freeze({
  [REPAIR_ENTRY_TYPE.QUALITY]: '/pages/exception/quality-repair/index',
  [REPAIR_ENTRY_TYPE.STANDARD]: '/pages/exception/repair-order/index',
})

function text(value) {
  return value == null ? '' : String(value).trim()
}

function decode(value) {
  try {
    return decodeURIComponent(String(value).replace(/\+/g, ' '))
  } catch (error) {
    return String(value)
  }
}

function parseQueryString(value) {
  const source = text(value)
  if (!source) return {}
  const queryText = source.includes('?') ? source.slice(source.indexOf('?') + 1).split('#', 1)[0] : source.replace(/^\?/, '')
  if (!queryText) return {}
  return queryText.split('&').reduce((result, pair) => {
    if (!pair) return result
    const separator = pair.indexOf('=')
    const key = decode(separator >= 0 ? pair.slice(0, separator) : pair)
    if (!key) return result
    const valueText = decode(separator >= 0 ? pair.slice(separator + 1) : '')
    result[key] = valueText
    return result
  }, {})
}

function parseQuery(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return { ...value }
  const source = text(value)
  if (!source) return {}
  if (/^[{[]/.test(source)) {
    try {
      const parsed = JSON.parse(source)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return { ...parsed }
    } catch (error) {
      // Fall through to URL-query parsing for malformed or non-JSON strings.
    }
  }
  return parseQueryString(source)
}

function firstValue(source, keys) {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null && text(value) !== '') return value
  }
  return undefined
}

export function normalizeRepairRouteQuery(query) {
  const normalized = parseQuery(query)
  const aliases = {
    flowType: ['flowType', 'flow_type'],
    businessType: ['businessType', 'business_type'],
    repairId: ['repairId', 'repair_order_id', 'repairOrderId', 'id'],
    repairNo: ['repairNo', 'repair_no', 'businessNo', 'business_no'],
    exceptionId: ['exceptionId', 'exception_id'],
    autoOpen: ['autoOpen', 'auto_open'],
  }
  Object.entries(aliases).forEach(([target, keys]) => {
    const value = firstValue(normalized, keys)
    if (value !== undefined && normalized[target] === undefined) normalized[target] = value
  })
  return normalized
}

function routePath(input = {}) {
  const raw = typeof input === 'string' ? input : firstValue(input, ['path', 'canonicalPath', 'canonical_path', 'component'])
  return text(raw).split(/[?#]/, 1)[0].replace(/^\/+|\/+$/g, '').toLowerCase()
}

function routeQuery(input = {}) {
  if (typeof input === 'string') return normalizeRepairRouteQuery(input)
  const pathQuery = text(firstValue(input, ['path', 'canonicalPath', 'canonical_path'])).includes('?')
    ? normalizeRepairRouteQuery(firstValue(input, ['path', 'canonicalPath', 'canonical_path']))
    : {}
  const query = { ...pathQuery, ...normalizeRepairRouteQuery(input.query) }
  const contextSources = [input, input.detail, input.data, input.order, input.repairOrder, input.repair_order]
    .map((source) => typeof source === 'string' ? parseQuery(source) : source)
  const keys = [
    'flowType', 'flow_type', 'businessType', 'business_type', 'repairId', 'repairOrderId',
    'repair_order_id', 'id', 'repairNo', 'repair_no', 'businessNo', 'business_no',
    'exceptionId', 'exception_id', 'autoOpen', 'auto_open', 'create', 'targetLevel',
    'projectId', 'moldId', 'partId', 'abnormalStage', 'abnormalDesc', 'priority',
    'repairLevel', 'from',
  ]
  contextSources.filter(Boolean).forEach((source) => {
    keys.forEach((key) => {
      if (query[key] === undefined && source[key] !== undefined && source[key] !== null && text(source[key]) !== '') {
        query[key] = source[key]
      }
    })
  })
  return normalizeRepairRouteQuery(query)
}

export function resolveRepairEntryType(input = {}) {
  const query = routeQuery(input)
  const inputSource = typeof input === 'object' && input ? input : {}
  const detailSources = [inputSource.detail, inputSource.data, inputSource.order, inputSource.repairOrder, inputSource.repair_order]
  const explicitFlowType = text(firstValue(query, ['flowType', 'flow_type'])).toLowerCase()
  const explicitBusinessType = text(firstValue(query, ['businessType', 'business_type'])).toLowerCase()
  const detailFlowType = detailSources
    .map((source) => text(firstValue(source, ['flowType', 'flow_type'])).toLowerCase())
    .find(Boolean)

  if (explicitFlowType === REPAIR_ENTRY_TYPE.QUALITY) return REPAIR_ENTRY_TYPE.QUALITY
  if (explicitBusinessType === REPAIR_ENTRY_TYPE.QUALITY) return REPAIR_ENTRY_TYPE.QUALITY
  if (detailFlowType === REPAIR_ENTRY_TYPE.QUALITY) return REPAIR_ENTRY_TYPE.QUALITY
  if (explicitBusinessType === REPAIR_ENTRY_TYPE.STANDARD) return REPAIR_ENTRY_TYPE.STANDARD
  if (routePath(input) === 'abnormal/repair') return REPAIR_ENTRY_TYPE.STANDARD
  return REPAIR_ENTRY_TYPE.STANDARD
}

export function appendRepairRouteQuery(path, query = {}) {
  const source = text(path)
  if (!source) return ''
  const [rawPath, existing = ''] = source.split('?', 2)
  const merged = { ...normalizeRepairRouteQuery(existing), ...normalizeRepairRouteQuery(query) }
  const queryText = Object.entries(merged)
    .filter(([, value]) => value !== undefined && value !== null && text(value) !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(typeof value === 'object' ? JSON.stringify(value) : String(value))}`)
    .join('&')
  return queryText ? `${rawPath}?${queryText}` : rawPath
}

export function resolveRepairMobilePath(input = {}) {
  const entryType = resolveRepairEntryType(input)
  const path = REPAIR_MOBILE_PATH[entryType]
  const query = routeQuery(input)
  return {
    entryType,
    path,
    query,
    url: appendRepairRouteQuery(path, query),
  }
}
