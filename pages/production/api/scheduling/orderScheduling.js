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

export const orderSchedulingApi = {
  orders(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/order-scheduling/orders/', cleanQuery(query)),
      '加载订单失败',
      { orders: [] }
    )
  },

  parts(orderName, expandSameMold = false) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/order-scheduling/parts/', cleanQuery({
        order: orderName,
        expand_same_mold: expandSameMold ? 1 : 0,
      })),
      '加载零件失败',
      { parts: [] }
    )
  },

  operations(partName, orderName) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/order-scheduling/operations/', cleanQuery({
        item: partName,
        order: orderName,
      })),
      '加载工序失败',
      { operations: [], machine_assignments: [], solver: null }
    )
  },

  action(orderName, partName, action) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/order-scheduling/action/', {
        order: orderName,
        part: partName,
        action,
      }),
      '执行排程操作失败'
    )
  },

  batchAction(orders = [], action) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/order-scheduling/batch-action/', {
        orders,
        action,
      }),
      '执行批量排程失败'
    )
  },
}
