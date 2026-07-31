import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function text(value, fallback) {
  const normalized = value == null ? '' : String(value).trim()
  return normalized || fallback
}

function success(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: text(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    ...defaults
  }
}

async function requestSafe(executor, fallback, defaults = {}) {
  try {
    return success(await executor(), defaults)
  } catch (error) {
    return failure(error, fallback, defaults)
  }
}

function cleanQuery(query = {}) {
  const next = {}
  Object.keys(query || {}).forEach((key) => {
    const value = query[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

export const purchaseDecisionApi = {
  listGroups(query = {}) {
    return requestSafe(
      () => http.get('/purchase/decision/list', cleanQuery(query)),
      '加载采购决策列表失败',
      { data: [] }
    )
  },

  getDetail(groupId, query = {}) {
    return requestSafe(
      () => http.get(`/purchase/decision/${encodeURIComponent(groupId)}`, cleanQuery(query)),
      '加载采购决策详情失败',
      { data: {} }
    )
  }
}
