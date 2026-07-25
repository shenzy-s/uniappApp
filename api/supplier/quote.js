import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text || fallback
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
    code: Number(error?.code || error?.statusCode || 500),
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

export const supplierQuoteApi = {
  async listTasks(query = {}) {
    try {
      const response = await http.get('/supplier/quote-task/list', query)
      return successResponse(response, { rows: [], total: 0 })
    } catch (error) {
      return failureResponse(error, '加载供应商报价任务失败', { rows: [], total: 0 })
    }
  },

  async submitTask(taskId, data) {
    try {
      const response = await http.post(`/supplier/quote-task/${encodeURIComponent(taskId)}/submit`, data)
      return successResponse(response)
    } catch (error) {
      return failureResponse(error, '提交供应商报价失败')
    }
  },
}
