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

export const schedulingPreplanApi = {
  orders(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/order-scheduling/orders/', cleanQuery({
        include_preplans: 1,
        page: 1,
        page_size: 500,
        ...query,
      })),
      '加载预排产工单失败',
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
      () => schedulingHttp.get('/scheduling/api/order-scheduling/operations/', cleanQuery({ item: partName, order: orderName })),
      '加载工序失败',
      { operations: [] }
    )
  },

  sessions(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/preplan/sessions/', cleanQuery(query)),
      '加载预排历史失败',
      { sessions: [] }
    )
  },

  result(sessionId) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/preplan/result/', cleanQuery({ session_id: sessionId })),
      '加载预排结果失败'
    )
  },

  recommendMode(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/recommend-mode/', payload),
      '获取排产模式建议失败'
    )
  },

  preview(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/preview/', payload),
      '生成预排方案失败'
    )
  },

  previewAsync(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/preview/async/', payload),
      '提交预排方案任务失败'
    )
  },

  previewTask(taskId) {
    return execute(
      () => schedulingHttp.get(`/scheduling/api/preplan/preview/task/${encodeURIComponent(taskId)}/`),
      '获取预排任务进度失败'
    )
  },

  recalc(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/recalc/', payload),
      '重新试排失败'
    )
  },

  discard(sessionId) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/discard/', { session_id: sessionId }),
      '废弃预排草案失败'
    )
  },

  approveOutsource(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/preplan/outsource/approve/', payload),
      '审批委外建议失败'
    )
  },
}
