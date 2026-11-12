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
    ? (response.data ?? (typeof response.success === 'boolean' ? response : fallback))
    : (response || fallback)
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

  moldOverdueDetail(moldNo) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/dashboard/mold-overdue-detail/', { mold_no: moldNo }),
      '加载模具逾期明细失败'
    )
  },

  orderAction(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/dashboard/order-action/', payload),
      '执行排产工单操作失败'
    )
  },

  outsourceBatchCandidates(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/outsource-batch/candidates/', cleanQuery(query)),
      '加载批量委外候选失败',
      { tree: [], process_options: [], batch_no_preview: '' }
    )
  },

  createOutsourceBatch(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/outsource-batch/create/', payload),
      '创建批量委外失败',
      {}
    )
  },

  outsourceOperation(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/machine-schedule/outsource/', payload),
      '提交工序委外失败'
    )
  },
}
