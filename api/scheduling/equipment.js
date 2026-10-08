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

export const schedulingEquipmentApi = {
  list(query = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/equipment/', query),
      '加载设备列表失败',
      { rows: [], process_catalog: [] }
    )
  },

  save(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/equipment/save/', payload),
      '保存设备失败'
    )
  },

  batchUpdateCapability(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/equipment/capability/batch-update/', payload),
      '批量修改设备能力失败'
    )
  },

  capacityPolicy() {
    return execute(
      () => schedulingHttp.get('/scheduling/api/capacity-reserve/policy/'),
      '加载产能预留策略失败',
      {}
    )
  },

  previewCapacityReserve(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/capacity-reserve/preview/', payload),
      '预览产能调节失败',
      {}
    )
  },

  applyCapacityReserve(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/capacity-reserve/apply/', payload),
      '应用产能调节失败',
      {}
    )
  },

  remove(payload = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/equipment/delete/', payload),
      '删除设备失败'
    )
  },
}
