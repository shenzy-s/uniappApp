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
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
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

export const steelPriceApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/master/steel-price/list', cleanQuery(query)),
      '加载钢料价格失败',
      { rows: [], total: 0 }
    )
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
      () => http.post('/master/steel-price', data),
      '新增钢料价格失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/master/steel-price', data),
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
