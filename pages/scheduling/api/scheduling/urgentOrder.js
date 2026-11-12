import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}, fallback = {}) {
  const hasEnvelope = response && typeof response === 'object' && (
    Object.prototype.hasOwnProperty.call(response, 'code')
    || Object.prototype.hasOwnProperty.call(response, 'msg')
    || Object.prototype.hasOwnProperty.call(response, 'message')
    || Object.prototype.hasOwnProperty.call(response, 'data')
  )
  const data = hasEnvelope ? (response.data ?? (typeof response.success === 'boolean' ? response : fallback)) : (response || fallback)
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    msg: response?.msg || response?.message || response?.error || '操作成功',
    data,
  }
}

function failure(error, message, fallback = {}) {
  console.error(message, error)
  return {
    code: -1,
    msg: error?.data?.error || error?.data?.msg || error?.message || message,
    data: fallback,
  }
}

async function execute(requester, message, fallback = {}) {
  try {
    return success(await requester(), fallback)
  } catch (error) {
    return failure(error, message, fallback)
  }
}

export const urgentOrderApi = {
  list() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/urgent-orders/'),
      '加载紧急插单失败',
      { orders: [] }
    )
  },

  insertTodos() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/urgent-order/insert-todo/'),
      '加载工程联络单插单待办失败',
      { todos: [] }
    )
  },

  schedule(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/urgent-order/schedule/', payload),
      '创建紧急插单失败'
    )
  },

  machineOptions() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/urgent-order/machine-options/'),
      '加载紧急插单机台失败',
      { machines: [] }
    )
  },

  evaluate(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/insertion-impact/', payload),
      '评估插单影响失败',
      {
        severity: 'low',
        summary: '暂无影响评估',
        affected_orders: 0,
        delayed_orders: 0,
        max_delay_days: 0,
        load_change: '-',
        suggestion: '-',
      }
    )
  },
}
