import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function cleanQuery(params = {}) {
  const source = { ...params }
  const aliases = {
    material_mark: 'materialMark',
    material_shape: 'materialShape',
    specification_text: 'specification',
    supplier_name: 'supplierName',
    effective_status: 'effectiveStatus',
    page_num: 'pageNum',
    page_size: 'pageSize',
  }
  Object.entries(aliases).forEach(([snakeKey, camelKey]) => {
    if (source[camelKey] === undefined && source[snakeKey] !== undefined) source[camelKey] = source[snakeKey]
    delete source[snakeKey]
  })
  return Object.keys(params).reduce((result, key) => {
    const normalizedKey = aliases[key] || key
    const value = source[normalizedKey]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[normalizedKey] = value
    }
    return result
  }, {})
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

function normalizePageResponse(response) {
  const payload = response?.data && typeof response.data === 'object' && !Array.isArray(response.data)
    ? response.data
    : response
  const rows = Array.isArray(response?.rows)
    ? response.rows
    : Array.isArray(payload?.rows)
      ? payload.rows
      : Array.isArray(payload)
        ? payload
        : []
  return {
    ...response,
    rows,
    total: Number(response?.total ?? payload?.total ?? rows.length) || 0,
  }
}

function cleanPayload(data = {}) {
  const aliases = {
    material_mark: 'materialMark',
    material_name: 'materialName',
    material_shape: 'materialShape',
    dimension_basis: 'dimensionBasis',
    dimension_start: 'dimensionStart',
    dimension_end: 'dimensionEnd',
    unit_price: 'unitPrice',
    tax_rate: 'taxRate',
    tax_included: 'taxIncluded',
    weight_tolerance_minus_percent: 'weightToleranceMinusPercent',
    weight_tolerance_plus_percent: 'weightTolerancePlusPercent',
    supplier_id: 'supplierId',
    supplier_ids: 'supplierIds',
    supplier_list: 'supplierList',
    effective_status: 'effectiveStatus',
    approval_status: 'approvalStatus',
  }
  return Object.keys(data).reduce((result, key) => {
    const value = data[key]
    if (value !== undefined && value !== '') result[aliases[key] || key] = value
    return result
  }, {})
}

export const steelPriceApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/master/steel-price/list', cleanQuery(query)),
      '加载钢料价格失败',
      { rows: [], total: 0 }
    ).then(normalizePageResponse)
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/master/steel-price/${encodeURIComponent(id)}`),
      '加载钢料价格详情失败',
      { data: null }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/master/steel-price', cleanPayload(data)),
      '新增钢料价格失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/master/steel-price', cleanPayload(data)),
      '修改钢料价格失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/master/steel-price/${encodeURIComponent(ids)}`),
      '删除钢料价格失败'
    )
  },

  listSuppliers(query = {}) {
    return executeRequest(
      () => http.get('/master/supplier/list', cleanQuery({
        pageNum: 1,
        pageSize: 1000,
        categoryName: '钢料',
        status: 'active',
        ...query,
      })),
      '加载钢料供应商失败',
      { rows: [], total: 0 }
    ).then(normalizePageResponse)
  },

  listMaterialMarks() {
    return executeRequest(
      () => http.get('/design/density/list', { pageNum: 1, pageSize: 1000 }),
      '加载材质列表失败',
      { rows: [], total: 0 }
    ).then(normalizePageResponse)
  },
}
