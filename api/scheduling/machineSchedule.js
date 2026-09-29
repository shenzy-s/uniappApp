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
    msg: response?.msg || response?.message || 'success',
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

export const machineScheduleApi = {
  list(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/machine-schedule/', cleanQuery(query)),
      'Load machine schedule failed',
      { machines: [], resources: [] }
    )
  },

  detail(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/machine-schedule/detail/', cleanQuery(query)),
      'Load machine schedule detail failed',
      { part: null, current_task: null, resources: [], operations: [] }
    )
  },

  removeTask(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/machine-schedule/remove-task/', payload),
      'Undo scheduled machine task failed',
      {}
    )
  },

  swapTasks(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/machine-schedule/swap/', payload, {
        // 插排或不同工时互换会触发局部 APS，需与管理端保持相同的长请求窗口。
        timeout: 30 * 60 * 1000,
      }),
      'Swap machine tasks failed',
      {}
    )
  },
}
