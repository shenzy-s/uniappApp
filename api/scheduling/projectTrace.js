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

export const projectTraceApi = {
  molds() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/business/molds/'),
      '加载项目进度失败',
      { molds: [] }
    )
  },

  parts(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/business/parts/', cleanQuery(query)),
      '加载零件进度失败',
      { parts: [] }
    )
  },

  tasks(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/business/tasks/', cleanQuery(query)),
      '加载工序任务失败',
      { tasks: [], total: 0, page: 1, page_size: 12 }
    )
  },
}
