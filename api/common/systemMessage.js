import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function text(value, fallback) {
  const content = value == null ? '' : String(value).trim()
  return content || fallback
}

function success(data, message = 'success') {
  return {
    code: API_CODE_SUCCESS,
    message,
    data
  }
}

function failure(error, fallback) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    data: null
  }
}

export const systemMessageApi = {
  async listMessages(params = {}) {
    try {
      const res = await http.get('/system/message/list', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], res?.msg || res?.message || 'success')
    } catch (error) {
      return failure(error, '加载消息中心失败')
    }
  },

  async markRead(payload = {}) {
    try {
      const res = await http.put('/system/message/read', payload)
      return success(res, res?.msg || res?.message || 'success')
    } catch (error) {
      return failure(error, '标记消息已读失败')
    }
  }
}
