import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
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

function failureResponse(message, defaults = {}) {
  return {
    code: 500,
    message,
    ...defaults,
  }
}

async function executeRequest(executor, fallbackMessage, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(messageText(error?.message, fallbackMessage), defaults)
  }
}

export const entrustQuotationApi = {
  listInvitations(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/my-invitations', query),
      '加载报价列表失败',
      { data: [] }
    )
  },

  saveDraftQuote(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/save-draft`, data),
      '保存报价草稿失败'
    )
  },

  submitQuote(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/quote`, {
        tax_included: true,
        ...data,
      }),
      '发送报价失败'
    )
  },

  declineInvitation(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/decline`, data),
      '拒绝询价失败'
    )
  }
}
