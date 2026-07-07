import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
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
  return { code: 500, message: messageText(error?.message, fallback), ...defaults }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

export const supplierSplitCategoryConfigApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/master/supplierSplitCategoryConfig/list', cleanQuery(query)),
      '加载供应商分组配置失败',
      { rows: [], total: 0, data: [] }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/master/supplierSplitCategoryConfig', data),
      '新增供应商分组配置失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/master/supplierSplitCategoryConfig', data),
      '修改供应商分组配置失败'
    )
  },

  listSuppliers(query = {}) {
    return executeRequest(
      () => http.get('/master/supplier/list', cleanQuery({
        pageNum: 1,
        pageSize: 1000,
        status: 'active',
        ...query,
      })),
      '加载供应商失败',
      { rows: [], total: 0 }
    )
  },
}
