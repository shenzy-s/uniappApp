import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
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

export const steelLongFeeApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/master/steel-long-fee/list', cleanQuery(query)),
      '加载长条费规则失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/master/steel-long-fee/${encodeURIComponent(id)}`),
      '加载长条费规则详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/master/steel-long-fee', data),
      '新增长条费规则失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/master/steel-long-fee', data),
      '修改长条费规则失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/master/steel-long-fee/${encodeURIComponent(ids)}`),
      '删除长条费规则失败'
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
    )
  },

  listMaterialMarks() {
    return executeRequest(
      () => http.get('/design/density/list', { pageNum: 1, pageSize: 1000 }),
      '加载材质列表失败',
      { rows: [], total: 0 }
    )
  },
}
