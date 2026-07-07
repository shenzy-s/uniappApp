import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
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
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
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

export const moldLedgerApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/warehouse/mold-ledger/list', cleanQuery(query)),
      '加载模具流水台账失败',
      { rows: [], total: 0 }
    )
  },

  summary(query = {}) {
    return executeRequest(
      () => http.get('/warehouse/mold-ledger/summary', cleanQuery(query)),
      '加载模具流水汇总失败',
      { data: {} }
    )
  },

  documentChain(query = {}) {
    return executeRequest(
      () => http.get('/warehouse/mold-ledger/document-chain', cleanQuery(query)),
      '加载单据链失败',
      { data: { ledger: null, nodes: [], ledgers: [] } }
    )
  },
}
