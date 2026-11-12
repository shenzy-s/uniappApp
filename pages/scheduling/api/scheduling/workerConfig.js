import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}, fallback = {}) {
  const hasEnvelope = response && typeof response === 'object' && (
    Object.prototype.hasOwnProperty.call(response, 'code')
    || Object.prototype.hasOwnProperty.call(response, 'msg')
    || Object.prototype.hasOwnProperty.call(response, 'message')
    || Object.prototype.hasOwnProperty.call(response, 'data')
  )
  const data = hasEnvelope ? (response.data ?? (typeof response.success === 'boolean' ? response : fallback)) : (response || fallback)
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

function endpoint(type) {
  const map = {
    workers: '/scheduling/api/worker-config/workers/',
    shifts: '/scheduling/api/worker-config/shift-templates/',
    workerShifts: '/scheduling/api/worker-config/worker-shifts/',
    assignments: '/scheduling/api/worker-config/assignments/',
  }
  return map[type] || map.workers
}

export const workerConfigApi = {
  list(type) {
    return execute(
      () => schedulingHttp.get(endpoint(type)),
      '加载排班配置失败',
      { rows: [] }
    )
  },

  save(type, payload = {}) {
    return execute(
      () => schedulingHttp.post(endpoint(type), payload),
      '保存排班配置失败'
    )
  },

  update(type, payload = {}) {
    return execute(
      () => schedulingHttp.put(endpoint(type), payload),
      '更新排班配置失败'
    )
  },

  removeWorkerShifts(workerShiftIds = []) {
    return execute(
      () => schedulingHttp.delete('/scheduling/api/worker-config/worker-shifts/batch/', { worker_shift_ids: workerShiftIds }),
      '批量删除人员排班失败'
    )
  },

  applyOvertime(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/worker-config/worker-shifts/overtime/', payload),
      '设置加班失败'
    )
  },

  cancelOvertime(workerShiftIds = []) {
    return execute(
      () => schedulingHttp.delete('/scheduling/api/worker-config/worker-shifts/overtime/', { worker_shift_ids: workerShiftIds }),
      '撤销加班失败'
    )
  },

  syncAssignments(payload = {}) {
    return execute(
      () => schedulingHttp.put('/scheduling/api/worker-config/assignments/sync/', payload),
      '同步人员设备分配失败'
    )
  },

  processingTasks(params = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/worker-config/processing-tasks/', params),
      '加载加工任务失败',
      { rows: [] }
    )
  },

  remove(type, payload = {}) {
    return execute(
      () => schedulingHttp.delete(endpoint(type), payload),
      '删除排班配置失败'
    )
  },
}
