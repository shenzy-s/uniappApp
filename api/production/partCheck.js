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

function isEmptyJsonParseError(error) {
  return /expecting value/i.test(String(error?.message || ''))
}

async function executeRequest(executor, fallback, defaults = {}, options = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    if (options.emptyJsonAsSuccess && isEmptyJsonParseError(error)) {
      return successResponse({}, defaults)
    }
    return failureResponse(error, fallback, defaults)
  }
}

export const partCheckApi = {
  listRecords(query = {}) {
    return executeRequest(
      () => http.get('/part/check/record/list', cleanQuery(query)),
      '加载零件齐套检查记录失败',
      { rows: [], total: 0 }
    )
  },

  listDetails(query = {}) {
    return executeRequest(
      () => http.get('/part/check/detail/list', cleanQuery(query)),
      '加载零件齐套检查明细失败',
      { rows: [], total: 0 }
    )
  },

  execute(moldId) {
    return executeRequest(
      () => http.post(`/part/check/execute/${encodeURIComponent(moldId)}`),
      '执行零件齐套检查失败',
      { data: {} },
      { emptyJsonAsSuccess: true }
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/part/check/${encodeURIComponent(ids)}`),
      '删除零件齐套检查记录失败'
    )
  },
}
