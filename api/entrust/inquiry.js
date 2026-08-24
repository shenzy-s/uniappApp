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
  detail(inquiryId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/${encodeURIComponent(inquiryId)}`),
      '加载询价详情失败',
      { data: {} }
    )
  },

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

  buyerQuote(inquiryId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/buyer-quote`),
      '加载采购报价与区间失败',
      { data: {} }
    )
  },

  projectBuyerQuote(projectId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/project/${encodeURIComponent(projectId)}/buyer-quote`),
      '加载项目采购报价失败',
      { data: null }
    )
  },

  saveBuyerQuote(inquiryId, data = {}) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/buyer-quote`, {
        ourQuoteAmount: data.ourQuoteAmount,
        autoAcceptMinAmount: data.autoAcceptMinAmount,
        autoAcceptMaxAmount: data.autoAcceptMaxAmount,
      }),
      '保存采购报价与区间失败',
      { data: {} }
    )
  },

  pendingBuyerQuoteList(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/pending-buyer-quote-list', cleanQuery({ page_num: 1, page_size: 100, ...query })),
      '加载待填报价列表失败',
      { rows: [], total: 0 }
    )
  },

  pendingInquirySendList(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/pending-inquiry-send-list', cleanQuery({ page_num: 1, page_size: 100, ...query })),
      '加载待发询价列表失败',
      { rows: [], total: 0 }
    )
  },

  pendingFinalPriceList(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/pending-final-price-list', cleanQuery({ page_num: 1, page_size: 100, ...query })),
      '加载待填成交价列表失败',
      { rows: [], total: 0 }
    )
  },

  sendInquiry(inquiryId, supplierIds = []) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/send`, {
        supplier_ids: supplierIds,
      }, { timeout: 120000 }),
      '发送询价失败'
    )
  },

  submitFinalDealPrice(inquiryId, data = {}) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/final-deal-price`, {
        quotationId: data.quotationId,
        finalDealAmount: data.finalDealAmount,
        approverOverrides: Array.isArray(data.approverOverrides) ? data.approverOverrides : [],
        selectedPartNos: Array.isArray(data.selectedPartNos) ? data.selectedPartNos : [],
      }),
      '提交成交价失败',
      { data: {} }
    )
  },

  dispatchAttempts(orderId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/order/${encodeURIComponent(orderId)}/dispatch-attempts`),
      '加载逐家发送轨迹失败',
      { data: {} }
    )
  },

  orderApprovalDetail(orderId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/order/${encodeURIComponent(orderId)}/approval-detail`),
      '加载委外审批价格明细失败',
      { data: {} }
    )
  },

  outsourceApprovalDetailByRequest(requestId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/purchase-request/${encodeURIComponent(requestId)}/outsource-approval-detail`),
      '加载委外审批价格明细失败',
      { data: {} }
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
