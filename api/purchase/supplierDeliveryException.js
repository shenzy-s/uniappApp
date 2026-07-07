import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function text(value, fallback) {
  const content = value == null ? '' : String(value).trim()
  return content || fallback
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

function success(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: text(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    ...defaults,
  }
}

async function execute(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return success(response, defaults)
  } catch (error) {
    return failure(error, fallback, defaults)
  }
}

export const purchaseSupplierDeliveryExceptionApi = {
  list(query = {}) {
    return execute(
      () => http.get('/purchase/supplier-delivery/exception/list', cleanQuery(query)),
      '加载采购异常处理列表失败',
      { rows: [], total: 0 }
    )
  },

  action(id, payload = {}) {
    return execute(
      () => http.put(`/purchase/supplier-delivery/exception/${encodeURIComponent(id)}/action`, payload),
      '处理采购异常失败'
    )
  },
}
