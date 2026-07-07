import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function text(value, fallback) {
  const content = value == null ? '' : String(value).trim()
  return content || fallback
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: text(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    ...defaults,
  }
}

export const purchaseWorkbenchApi = {
  async getSummary() {
    try {
      const response = await http.get('/purchase/workbench/summary')
      return successResponse(response, { data: {} })
    } catch (error) {
      return failureResponse(error, '加载采购工作台待办失败', { data: {} })
    }
  },
}
