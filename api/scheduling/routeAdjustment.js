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
    msg: error?.data?.error || error?.data?.msg || error?.message || message,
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

export const routeAdjustmentApi = {
  workOrders(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/route-adjustment/work-orders/', cleanQuery(query)),
      '加载工单列表失败',
      { rows: [], total: 0, needs_init: false }
    )
  },

  detail(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/route-adjustment/detail/', cleanQuery(query)),
      '加载工艺路线失败',
      { work_order: null, item: null, steps: [], available_processes: [], history: [] }
    )
  },

  history(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/route-adjustment/history/', cleanQuery(query)),
      '加载调整历史失败',
      { rows: [] }
    )
  },

  init(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/route-adjustment/init/', payload),
      '初始化路线失败'
    )
  },

  preview(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/route-adjustment/preview/', payload),
      '预览调整失败',
      { success: false, errors: [], effects: [], route_steps: [] }
    )
  },

  apply(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/route-adjustment/apply/', payload),
      '应用调整失败'
    )
  },

  deleteHistory(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/route-adjustment/history/delete/', payload),
      '删除历史失败',
      { rows: [], deleted_count: 0 }
    )
  },

  undoHistory(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/route-adjustment/history/undo/', payload),
      '撤销调整失败'
    )
  },
}
