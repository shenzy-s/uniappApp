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

async function execute(requester, message, fallback = {}) {
  try {
    return success(await requester(), fallback)
  } catch (error) {
    return failure(error, message, fallback)
  }
}

export const toolingApi = {
  overview() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/tooling/overview/'),
      '加载刀具总览失败',
      { kpis: {}, recent_tool_exceptions: [], conflicts: [], work_report_summary: [], process_catalog: [] }
    )
  },

  requirements(params = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/tooling/requirements/', params),
      '加载配刀规则失败',
      { rows: [], process_types: [] }
    )
  },

  saveRequirement(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/tooling/requirements/', payload),
      '保存配刀规则失败'
    )
  },

  profiles(params = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/tooling/profiles/', params),
      '加载设备刀具档案失败',
      { rows: [], categories: [] }
    )
  },

  saveProfile(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/tooling/profiles/', payload),
      '保存设备刀具档案失败'
    )
  },

  setups(params = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/tooling/setups/', params),
      '加载换刀执行失败',
      { rows: [], setup_types: [] }
    )
  },

  saveSetup(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/tooling/setups/', payload),
      '创建换刀执行失败'
    )
  },

  setupAction(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/tooling/setups/', payload),
      '执行换刀操作失败'
    )
  },

  library(params = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/tooling/library/', params),
      '加载刀库失败',
      { rows: [], categories: [], tool_types: [], statuses: [] }
    )
  },
}
