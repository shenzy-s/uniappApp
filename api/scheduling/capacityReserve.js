import { API_CODE_SUCCESS } from '../../constants/app'
import { schedulingHttp } from '../request'

function success(response = {}, fallback = {}) {
  const hasCodeEnvelope = response && typeof response === 'object' && Object.prototype.hasOwnProperty.call(response, 'code')
  const hasDataEnvelope = response && typeof response === 'object' && Object.prototype.hasOwnProperty.call(response, 'data')
  const data = hasDataEnvelope ? (response.data ?? fallback) : (response || fallback)
  return {
    code: hasCodeEnvelope ? response.code : API_CODE_SUCCESS,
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

function payload(input = {}) {
  return {
    reservePercent: input.reservePercent,
    reserve_percent: input.reservePercent,
    category: queryCategory(input.category) || undefined,
    startTime: input.startTime || undefined,
    start_time: input.startTime || undefined,
    endTime: input.endTime || undefined,
    end_time: input.endTime || undefined,
    reason: input.reason || undefined,
  }
}

function queryCategory(value) {
  if (value === undefined || value === null || value === 'undefined') return ''
  return String(value).trim()
}

const fallback = {
  reservedEquipment: [],
  reserved_equipment: [],
  enabledEquipment: [],
  enabled_equipment: [],
  unavailableEquipment: [],
  unavailable_equipment: [],
  allEquipment: [],
  all_equipment: [],
}

export const capacityReserveApi = {
  policy(input = {}) {
    return execute(
      () => schedulingHttp.get('/scheduling/api/capacity-reserve/policy/', {
        category: queryCategory(input.category),
      }, { timeout: 120000 }),
      '产能余量策略读取失败',
      fallback
    )
  },

  preview(input = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/capacity-reserve/preview/', payload(input), { timeout: 120000 }),
      '产能余量预览失败',
      fallback
    )
  },

  apply(input = {}) {
    return execute(
      () => schedulingHttp.post('/scheduling/api/capacity-reserve/apply/', payload(input), { timeout: 600000 }),
      '产能余量调整失败',
      fallback
    )
  },
}
