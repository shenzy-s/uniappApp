import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function cleanQuery(params = {}) {
  return Object.keys(params || {}).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && normalizeText(value) !== '') result[key] = value
    return result
  }, {})
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

export const entrustInquiryApi = {
  groupedList(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/grouped-list', cleanQuery(query)),
      '加载询价管理列表失败',
      { rows: [], total: 0 }
    )
  },

  pendingAwardList(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/pending-award-list', cleanQuery({
        pageNum: 1,
        pageSize: 100,
        ...query
      })),
      '加载待定标询价失败',
      { rows: [], total: 0 }
    )
  },

  award(inquiryId, quotationId, approverOverrides = [], selectedPartNos = []) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/award/${encodeURIComponent(quotationId)}`, {
        approverOverrides,
        selectedPartNos
      }),
      '确认下单失败'
    )
  },

  reviewDelivery(quotationId, accepted) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/quotation/${encodeURIComponent(quotationId)}/delivery-review`, {
        accepted: Boolean(accepted)
      }),
      accepted ? '同意延期交期失败' : '拒绝延期交期失败'
    )
  },

  updateDeliveryDate(inquiryId, deliveryDate) {
    return executeRequest(
      () => http.put(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/delivery-date`, { delivery_date: deliveryDate }),
      '更新交付日期失败'
    )
  },

  launchConfig(processCode) {
    return executeRequest(
      () => http.get(`/workflow/process/${encodeURIComponent(processCode)}/launchConfig`),
      '读取审批流程失败',
      { data: {} }
    )
  },
}
