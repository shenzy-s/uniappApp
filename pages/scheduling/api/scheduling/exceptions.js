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

export const schedulingExceptionApi = {
  list(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/exceptions/', cleanQuery(query)),
      '加载异常列表失败',
      { rows: [], total: 0 }
    )
  },

  resources() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/device-work-report/resources/'),
      '加载设备列表失败',
      { rows: [] }
    )
  },

  partLinks(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/exceptions/parts/', cleanQuery(query)),
      '加载工单零件失败',
      { rows: [] }
    )
  },

  deviceContext(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/exceptions/device-context/', cleanQuery(query)),
      '加载设备上下文失败',
      {}
    )
  },

  backfillMachineStatus(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/exceptions/backfill-machine-status/', payload),
      '回填设备状态失败'
    )
  },

  create(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/exceptions/', payload),
      '上报异常失败'
    )
  },

  handle(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/exception-handle/', payload),
      '处理异常失败'
    )
  },

  update(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/exceptions/update/', payload),
      '更新异常失败'
    )
  },

  scheduleAdjustments(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/schedule-adjustments/', cleanQuery(query)),
      '加载排程调整案例失败',
      { rows: [], count: 0 }
    )
  },

  refreshScheduleAdjustment(caseId) {
    return execute(
      () => schedulingHttp.post(`/scheduling/api/schedule-adjustments/${encodeURIComponent(caseId)}/refresh/`),
      '重新仿真排程调整方案失败'
    )
  },

  applyScheduleAdjustment(caseId, strategyId) {
    return execute(
      () => schedulingHttp.post(`/scheduling/api/schedule-adjustments/${encodeURIComponent(caseId)}/apply/`, {
        strategy_id: strategyId,
      }),
      '确认排程调整方案失败'
    )
  },
}
