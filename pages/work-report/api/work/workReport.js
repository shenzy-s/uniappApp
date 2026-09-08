import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function success(data, message = 'success') {
  return {
    code: API_CODE_SUCCESS,
    message,
    data
  }
}

function failure(message) {
  return {
    code: 500,
    message,
    data: null
  }
}

function normalizeDashboardPayload(res, defaultPageSize = 20) {
  const payload = res && typeof res === 'object'
    ? (res.data && typeof res.data === 'object' ? res.data : res)
    : {}
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  return {
    rows,
    total: Number.isFinite(Number(payload.total)) ? Number(payload.total) : rows.length,
    page: Number.isFinite(Number(payload.page)) ? Number(payload.page) : 1,
    pageSize: Number.isFinite(Number(payload.page_size ?? payload.pageSize))
      ? Number(payload.page_size ?? payload.pageSize)
      : defaultPageSize
  }
}

function buildUploadUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}

function getUploadToken() {
  return normalizeText(uni.getStorageSync(STORAGE_KEY_TOKEN))
}

export const workReportApi = {
  async list(limit = 50) {
    try {
      const res = await http.get('/production/workReport/mobile/list', { limit })
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, '加载工序报工记录失败'))
    }
  },

  async listOrders(query = '', limit = 20) {
    try {
      const params = { limit }
      const queryText = normalizeText(query)
      if (queryText.length > 0) {
        params.q = queryText
      }
      const res = await http.get('/production/workReport/mobile/orders', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, '加载工序节点失败'))
    }
  },

  async listDashboardOrders(query = {}) {
    try {
      const res = await http.get('/scheduling/api/dashboard/orders/', query)
      return success(normalizeDashboardPayload(res, Number(query.page_size ?? query.pageSize ?? 20)), 'success')
    } catch (error) {
      try {
        const keyword = normalizeText(query.q ?? query.search ?? query.keyword)
        const limit = Number(query.page_size ?? query.pageSize ?? 1000) || 1000
        const fallbackQuery = { limit }
        if (keyword) fallbackQuery.q = keyword
        const fallbackRes = await http.get('/production/procedureWorkReport/orders', fallbackQuery)
        return success(normalizeDashboardPayload(fallbackRes, limit), 'success')
      } catch (fallbackError) {
        return failure(messageText(fallbackError?.message || error?.message, '加载工序进度失败'))
      }
    }
  },

  async runDashboardOrderAction(payload) {
    try {
      const res = await http.post('/scheduling/api/dashboard/order-action/', payload)
      if (res?.code == null || res.code === API_CODE_SUCCESS) {
        return success(res?.data ?? res, 'success')
      }
      return failure(messageText(res?.msg || res?.message, '工序动作执行失败'))
    } catch (error) {
      return failure(messageText(error?.message, '工序动作执行失败'))
    }
  },

  async changeDashboardMoldDueAndReplan(payload) {
    try {
      const res = await http.post('/scheduling/api/dashboard/mold-due-replan/', payload)
      if (res?.code != null && res.code !== API_CODE_SUCCESS) {
        return failure(messageText(res?.msg || res?.message, '更改模具交期并重排失败'))
      }
      const data = res?.data ?? res
      if (data?.success === false) {
        return failure(messageText(data?.message, '更改模具交期并重排失败'))
      }
      return success(data, messageText(data?.message, '模具交期已更新并完成重排'))
    } catch (error) {
      return failure(messageText(error?.message, '更改模具交期并重排失败'))
    }
  },

  async outsourceDashboardOrder(payload) {
    try {
      const res = await http.post('/scheduling/api/machine-schedule/outsource/', payload)
      if (res?.code == null || res.code === API_CODE_SUCCESS) {
        return success(res?.data ?? res, 'success')
      }
      return failure(messageText(res?.msg || res?.message, '工序委外失败'))
    } catch (error) {
      return failure(messageText(error?.message, '工序委外失败'))
    }
  },

  async save(payload) {
    try {
      const res = await http.post('/production/workReport/mobile/save', payload)
      if (res?.code === API_CODE_SUCCESS && res?.success === true) {
        return success(res, 'success')
      }
      return failure(messageText(res?.msg || res?.message, '工序报工提交失败'))
    } catch (error) {
      return failure(messageText(error?.message, '工序报工提交失败'))
    }
  },

  uploadImage(filePath) {
    return new Promise((resolve, reject) => {
      const token = getUploadToken()
      uni.uploadFile({
        url: buildUploadUrl('/common/upload'),
        filePath,
        name: 'file',
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success: (res) => {
          try {
            const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
            if (data?.code === API_CODE_SUCCESS && normalizeText(data?.fileName)) {
              resolve({
                fileName: data.fileName,
                url: data.url || buildUploadUrl(data.fileName)
              })
              return
            }
            reject(new Error(messageText(data?.msg || data?.message, '图片上传失败')))
          } catch (error) {
            reject(new Error('图片上传响应解析失败'))
          }
        },
        fail: (error) => {
          reject(new Error(messageText(error?.errMsg, '图片上传失败')))
        }
      })
    })
  }
}
