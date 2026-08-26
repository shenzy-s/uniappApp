import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
    return result
  }, {})
}

function messageText(value, fallback) {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function normalizeResponse(response, defaults = {}) {
  return {
    ...defaults,
    ...response,
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    return normalizeResponse(await executor(), defaults)
  } catch (error) {
    const statusCode = Number(error?.statusCode)
    if (!Number.isFinite(statusCode) || statusCode <= 0) {
      return {
        code: 500,
        statusCode: 500,
        message: messageText(error?.message, fallback),
        ...defaults,
      }
    }
    return {
      code: statusCode,
      statusCode,
      message: messageText(error?.message, fallback),
      ...defaults,
    }
  }
}

function listRequest(url, query, fallback) {
  return executeRequest(
    () => http.get(url, cleanQuery(query)),
    fallback,
    { rows: [], total: 0 }
  )
}

export const reconcilePriceApi = {
  approvals(query = {}) {
    return listRequest('/purchase/price-approval/list', query, '加载价格审批失败')
  },

  configs(query = {}) {
    return listRequest('/master/reconcile-config/list', query, '加载供应商对账配置失败')
  },

  outsource(query = {}) {
    return listRequest('/master/outsource-price/list', query, '加载委外价格本失败')
  },

  config(id) {
    return executeRequest(
      () => http.get(`/master/reconcile-config/${id}`),
      '加载供应商对账配置详情失败',
      { data: null }
    )
  },

  configOptions() {
    return executeRequest(
      () => http.get('/master/reconcile-config/options'),
      '加载对账配置选项失败',
      { data: {} }
    )
  },

  addConfig(data) {
    return executeRequest(() => http.post('/master/reconcile-config', data), '新增供应商对账配置失败')
  },

  updateConfig(data) {
    return executeRequest(() => http.put('/master/reconcile-config', data), '修改供应商对账配置失败')
  },

  toggleConfig(id, status) {
    return executeRequest(
      () => http.put(`/master/reconcile-config/${id}/toggle/${status}`),
      '更新供应商对账配置状态失败'
    )
  },

  getAutoReconcileEvent(id) {
    return executeRequest(
      () => http.get(`/master/reconcile-config/auto-event/${encodeURIComponent(id)}`),
      '加载自动对账事件失败',
      { data: null }
    )
  },

  retryAutoReconcileEvent(id) {
    return executeRequest(
      () => http.post(`/master/reconcile-config/auto-event/${encodeURIComponent(id)}/retry`),
      '重试自动对账事件失败',
      { data: null }
    )
  },

  partners(query = {}) {
    return listRequest('/master/supplier/list', {
      pageNum: 1,
      pageSize: 1000,
      partnerType: 0,
      status: 'active',
      ...query,
    }, '加载供应商和加工方失败')
  },
}
