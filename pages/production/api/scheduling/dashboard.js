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

export const schedulingDashboardApi = {
  outsourceBatchCandidates(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/outsource-batch/candidates/', cleanQuery(query), { timeout: 15000 }),
      '加载批量委外候选树失败',
      { tree: [], process_options: [], batch_no_preview: '' }
    )
  },

  createOutsourceBatch(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/outsource-batch/create/', payload, { timeout: 20000 }),
      '创建批量委外失败',
      {}
    )
  },

  outsourceOperation(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/machine-schedule/outsource/', payload, { timeout: 20000 }),
      '提交工序委外失败',
      {}
    )
  },
}
