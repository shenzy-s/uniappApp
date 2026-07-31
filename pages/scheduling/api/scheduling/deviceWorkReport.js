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

export const deviceWorkReportApi = {
  resources() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/device-work-report/resources/'),
      '加载设备资源失败',
      { rows: [] }
    )
  },

  detail(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/device-work-report/', cleanQuery(query)),
      '加载设备报工失败',
      { rows: [], current_workers: [], worker_warning_summary: {} }
    )
  },
}
