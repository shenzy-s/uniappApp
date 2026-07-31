import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}, fallback = {}) {
  const hasEnvelope = response && typeof response === 'object' && (
    Object.prototype.hasOwnProperty.call(response, 'code')
    || Object.prototype.hasOwnProperty.call(response, 'msg')
    || Object.prototype.hasOwnProperty.call(response, 'message')
    || Object.prototype.hasOwnProperty.call(response, 'data')
  )
  const data = hasEnvelope ? (response.data ?? fallback) : (response || fallback)
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    msg: response?.msg || response?.message || '操作成功',
    data,
  }
}

function failure(error, message, fallback = {}) {
  console.error(message, error)
  return {
    code: -1,
    msg: error?.data?.msg || error?.message || message,
    data: fallback,
  }
}

function cleanQuery(query = {}) {
  const next = {}
  Object.keys(query).forEach((key) => {
    const value = query[key]
    if (value !== undefined && value !== null && value !== '') next[key] = value
  })
  return next
}

async function execute(requester, message, fallback = {}) {
  try {
    return success(await requester(), fallback)
  } catch (error) {
    return failure(error, message, fallback)
  }
}

export const ganttApi = {
  plan() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/gantt/plan/', null, { timeout: 120000 }),
      '加载甘特计划失败',
      { plan_rows: [] }
    )
  },

  bars(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/gantt/bars/', cleanQuery(query), { timeout: 120000 }),
      '加载甘特工序失败',
      { bars: [] }
    )
  },

  move(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/gantt/move/', payload),
      '调整甘特工序失败'
    )
  },
}
