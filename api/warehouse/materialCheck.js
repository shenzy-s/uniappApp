import { API_CODE_SUCCESS } from '../../constants/app'
import { reconcileCheckExecution } from '../checkExecution'
import { erpApiUrl, http } from '../request'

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

export const materialCheckApi = {
  listRecords(query = {}) {
    return executeRequest(
      () => http.get(erpApiUrl('/material/check/record/list'), cleanQuery(query)),
      '加载齐套检查记录失败',
      { rows: [], total: 0 }
    )
  },

  listDetails(query = {}) {
    return executeRequest(
      () => http.get(erpApiUrl('/material/check/detail/list'), cleanQuery(query)),
      '加载齐套检查明细失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(erpApiUrl(`/material/check/record/${encodeURIComponent(id)}`)),
      '加载齐套检查详情失败',
      { data: {} }
    )
  },

  async execute(moldId) {
    const startedAt = Date.now()
    const response = await executeRequest(
      () => http.post(erpApiUrl(`/material/check/execute/${encodeURIComponent(moldId)}`)),
      '执行齐套检查失败',
      { data: {} },
      { emptyJsonAsSuccess: true }
    )
    return reconcileCheckExecution({
      response,
      moldId,
      startedAt,
      successMessage: '检查完成',
      loadRecords: () => http.get(
        erpApiUrl('/material/check/record/list'),
        cleanQuery({ pageNum: 1, pageSize: 3, moldId })
      ),
    })
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(erpApiUrl(`/material/check/${encodeURIComponent(ids)}`)),
      '删除齐套检查记录失败'
    )
  },
}
