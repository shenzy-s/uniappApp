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

function normalizeTaskQuery(query = {}) {
  const pageNum = Math.max(Number(query.pageNum) || 1, 1)
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100)
  return { ...query, pageNum, pageSize }
}

export const supplierQuoteApi = {
  async listTasks(query = {}) {
    try {
      const response = await http.get('/supplier/quote-task/list', normalizeTaskQuery(query))
      return successResponse(response, { rows: [], total: 0 })
    } catch (error) {
      return failureResponse(error, '加载供应商报价任务失败', { rows: [], total: 0 })
    }
  },

  async listAllTasks(query = {}) {
    const pageSize = 100
    const first = await this.listTasks({ ...query, pageNum: 1, pageSize })
    if (Number(first?.code) !== API_CODE_SUCCESS) return first
    const firstRows = first.rows || first.data?.rows || []
    const total = Math.max(Number(first.total ?? first.data?.total) || firstRows.length, firstRows.length)
    if (firstRows.length >= total) return { ...first, rows: firstRows, total }

    const pageCount = Math.ceil(total / pageSize)
    const responses = await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, index) =>
        this.listTasks({ ...query, pageNum: index + 2, pageSize })
      )
    )
    const failed = responses.find((response) => Number(response?.code) !== API_CODE_SUCCESS)
    if (failed) return failed
    const rows = responses.reduce(
      (result, response) => result.concat(response.rows || response.data?.rows || []),
      [...firstRows]
    )
    return { ...first, rows, total }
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
