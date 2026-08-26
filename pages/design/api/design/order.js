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

function responseErrorMessage(error, fallback) {
  const payload = error?.response || {}
  const detail = Array.isArray(payload?.detail)
    ? payload.detail.map((item) => item?.msg || item?.message || item?.detail || item).join('; ')
    : payload?.detail
  return messageText(payload?.msg || payload?.message || detail || error?.message, fallback)
}

function failureResponse(error, fallback, defaults = {}) {
  const statusCode = Number(error?.statusCode)
  const code = Number.isFinite(statusCode) && statusCode > 0 ? statusCode : 500
  return {
    ...defaults,
    code,
    statusCode: code,
    message: responseErrorMessage(error, fallback),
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

export const designOrderApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/design/order/list', cleanQuery(query)),
      '加载设计订单列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(requestId) {
    return executeRequest(
      () => http.get(`/design/order/${encodeURIComponent(requestId)}`),
      '加载设计订单详情失败',
      { data: {} }
    )
  },

  updateItem(detailId, data = {}) {
    return executeRequest(
      () => http.put(`/design/order/item/${encodeURIComponent(detailId)}`, data),
      '修改设计订单明细失败'
    )
  },

  approve(requestId, data = {}) {
    return executeRequest(
      () => http.post(`/design/order/${encodeURIComponent(requestId)}/approve`, data),
      '设计订单审批通过失败'
    )
  },

  resubmit(requestId) {
    return executeRequest(
      () => http.post(`/design/order/${encodeURIComponent(requestId)}/resubmit`),
      '设计订单重新提交失败'
    )
  },

  remove(requestId) {
    return executeRequest(
      () => http.delete(`/design/order/${encodeURIComponent(requestId)}`),
      '删除设计订单失败'
    )
  },

  saveItemScrapDecision(detailId, data = {}) {
    return executeRequest(
      () => http.post(`/design/order/item/${encodeURIComponent(detailId)}/scrap-decision`, data),
      '保存闲置料决策失败'
    )
  },

  saveDraftItemScrapDecision(draftId, seq, data = {}) {
    return executeRequest(
      () => http.post(`/design/order/draft/${encodeURIComponent(draftId)}/item/${encodeURIComponent(seq)}/scrap-decision`, data),
      '保存闲置料决策失败'
    )
  },

  releaseItemScrapDecision(detailId, data = {}) {
    return executeRequest(
      () => http.post(`/design/order/item/${encodeURIComponent(detailId)}/scrap-release`, data),
      '释放闲置料失败'
    )
  },

  releaseDraftItemScrapDecision(draftId, seq) {
    return executeRequest(
      () => http.post(`/design/order/draft/${encodeURIComponent(draftId)}/item/${encodeURIComponent(seq)}/scrap-release`),
      '释放闲置料失败'
    )
  },
}
