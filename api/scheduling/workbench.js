import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}, fallback = {}) {
  const hasEnvelope = response && typeof response === 'object' && (
    Object.prototype.hasOwnProperty.call(response, 'code')
    || Object.prototype.hasOwnProperty.call(response, 'msg')
    || Object.prototype.hasOwnProperty.call(response, 'message')
    || Object.prototype.hasOwnProperty.call(response, 'data')
  )
  const data = hasEnvelope
    ? (response.data ?? fallback)
    : (response || fallback)
  const responseCode = response?.code
  return {
    code: responseCode === undefined || responseCode === null || responseCode === ''
      ? API_CODE_SUCCESS
      : Number(responseCode),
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
    if (value !== undefined && value !== null && value !== '') {
      next[key] = value
    }
  })
  return next
}

async function execute(requester, message, fallback = {}) {
  try {
    const res = await requester()
    return success(res, fallback)
  } catch (error) {
    return failure(error, message, fallback)
  }
}

export const schedulingWorkbenchApi = {
  overview() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/dashboard/overview/'),
      '加载排产管理工作台概览失败',
      { process_cards: {} }
    )
  },

  orders(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/dashboard/orders/', cleanQuery(query)),
      '加载排产管理工作台工单失败',
      { rows: [], total: 0 }
    )
  },

  orderMolds(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/dashboard/order-molds/', cleanQuery(query)),
      '加载排产管理工作台模具列表失败',
      { rows: [], total: 0, operation_total: 0, grouped_by_mold: true }
    )
  },

  orderAction(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/order-action/', payload),
      '执行排产工单操作失败'
    )
  },

  previewNc(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/send-nc/preview/', payload),
      '加载NC文件失败',
      { success: false, entries: [] }
    )
  },

  sendNc(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/send-nc/', payload),
      '发送NC失败'
    )
  },

  moldDueReplan(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/mold-due-replan/', payload),
      '更改模具交期并重排失败'
    )
  },
}
