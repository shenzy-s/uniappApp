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
  const message = isEmptyJsonResponseError(error)
    ? '接口返回为空或不是有效JSON，请检查后端响应'
    : messageText(error?.message || error?.errMsg || error, fallback)
  return { code: 500, message, ...defaults }
}

function isEmptyJsonResponseError(error) {
  const message = normalizeText(error?.message || error?.errMsg || error).toLowerCase()
  return message.includes('expecting value') || message.includes('unexpected end of json')
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

export const inspectionApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/quality/inspection/list', cleanQuery(query)),
      '加载质检任务失败',
      { rows: [], total: 0 }
    )
  },

  detail(taskId) {
    return executeRequest(
      () => http.get(`/quality/inspection/${encodeURIComponent(taskId)}`),
      '加载质检任务详情失败',
      { data: {} }
    )
  },

  claim(taskId) {
    return executeRequest(async () => {
      try {
        const response = await http.put(`/quality/inspection/${encodeURIComponent(taskId)}/claim`)
        const responseMessage = response?.msg || response?.message || ''
        if (response?.code !== undefined && response.code !== API_CODE_SUCCESS && isEmptyJsonResponseError(responseMessage)) {
          return { code: API_CODE_SUCCESS, msg: '领取成功' }
        }
        return response
      } catch (error) {
        if (isEmptyJsonResponseError(error)) return { code: API_CODE_SUCCESS, msg: '领取成功' }
        throw error
      }
    }, '领取质检任务失败')
  },

  submit(taskId, data) {
    return executeRequest(
      () => http.put(`/quality/inspection/${encodeURIComponent(taskId)}/submit`, data),
      '提交质检结果失败'
    )
  },
}
