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

export const workbenchReminderAckApi = {
  get(signature, itemKeys = []) {
    return executeRequest(
      () => http.get('/workflow/workbenchReminder/ack', {
        signature,
        itemKeys: itemKeys.join(','),
      }),
      '检查待办提醒确认状态失败',
      { data: { acknowledged: false } }
    )
  },

  acknowledge(signature, itemKeys = []) {
    return executeRequest(
      () => http.post('/workflow/workbenchReminder/ack', { signature, itemKeys }),
      '确认待办提醒失败'
    )
  },
}
