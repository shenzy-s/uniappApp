import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

const ROLE_CONTEXT = {
  key: 'finance_user',
  label: '璐㈠姟浜哄憳',
  title: '璐㈠姟浜哄憳AI瀵硅瘽'
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return String(path).startsWith('http') ? path : `${base}${String(path).startsWith('/') ? path : `/${path}`}`
}

function reconcileDownloadHeaders() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }
  return header
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const detail = res.data?.detail
        const message = detail?.message || detail || res.data?.message || res.data?.msg || `CAIGOU 请求失败 (${res.statusCode})`
        const error = new Error(String(message))
        error.statusCode = res.statusCode
        error.code = detail?.code || res.data?.code || res.data?.errorCode || res.data?.error_code || null
        reject(error)
      },
      fail: (error) => reject(new Error(error.errMsg || 'CAIGOU 缃戠粶璇锋眰澶辫触'))
    })
  })
}

function success(data, defaults = {}) {
  return { code: 200, message: 'success', ...defaults, data }
}

function failure(error, fallback, defaults = {}) {
  return { code: 500, message: error?.message || fallback, ...defaults }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  return []
}

export const financeAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '璐㈠姟浜哄憳AI瀵硅瘽') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: ROLE_CONTEXT.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍒涘缓璐㈠姟浜哄憳 AI 瀵硅瘽澶辫触', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳 AI 瀵硅瘽澶辫触', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}?itemLimit=200`
      })
      return success(data)
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳寰呭姙澶辫触', { data: [] })
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取财务对账明细失败', { data: null })
    }
  },

  async getReconcileStatementDetailDocumentChain(statementId, detailId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/document-chain`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取对账单据链失败', { data: null })
    }
  },

  async saveReconcileStatementDetailReview(statementId, detailId, input = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/review${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'PUT',
        data: {
          businessRevision: input.businessRevision,
          reviewRole: 'finance',
          remark: String(input.remark || '').trim() || undefined,
          confirmed: input.confirmed !== false
        }
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '保存财务明细复核失败')
    }
  },

  async submitReconcileWorkflowTask(taskId, action, input = {}) {
    try {
      if (!['approve', 'reject'].includes(action)) throw new Error('财务对账审批动作无效')
      const data = await caigouRequest({
        url: `/api/reconcile/workflow/tasks/${encodeURIComponent(String(taskId))}/${encodeURIComponent(action)}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'POST',
        data: input
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, action === 'approve' ? '财务确认对账失败' : '财务退回对账失败')
    }
  },

  async listSidebarSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳鍘嗗彶浼氳瘽澶辫触', { data: [] })
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}?roleResident=${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍔犺浇浼氳瘽澶辫触', { state: {} })
    }
  },

  async sendMessage(sessionId, content, attachments = []) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, displayContent: content, attachments, activeRoleKey: ROLE_CONTEXT.key },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍙戦€佽储鍔′汉鍛?AI 娑堟伅澶辫触', { state: {} })
    }
  },

  async listArchivedStatements() {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements${buildQuery({ archiveStatus: 'archived', pageNum: 1, pageSize: 200 })}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '加载已归档对账记录失败')
      }
      const rows = normalizeList(response)
      const total = response?.total ?? response?.data?.total ?? rows.length
      return success(rows, { total })
    } catch (error) {
      return failure(error, '加载已归档对账记录失败', { data: [], total: 0 })
    }
  },

  async getStatementDetail(statementId) {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '加载对账单详情失败')
      }
      return success(response?.data || response)
    } catch (error) {
      return failure(error, '加载对账单详情失败', { data: null })
    }
  },

  async findStatementByNo(statementNo) {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements/by-no/${encodeURIComponent(String(statementNo))}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '按对账单号查找失败')
      }
      return success(response?.data || response || null)
    } catch (error) {
      return failure(error, '按对账单号查找失败', { data: null })
    }
  },

  async downloadReconcileStatement(statementId) {
    try {
      // #ifdef H5
      const file = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest()
        xhr.open('GET', caigouUrl(`/api/reconcile/statements/${encodeURIComponent(String(statementId))}/export`), true)
        xhr.responseType = 'blob'
        xhr.timeout = 120000
        Object.entries(reconcileDownloadHeaders()).forEach(([key, value]) => xhr.setRequestHeader(key, value))
        xhr.onload = () => {
          if (xhr.status < 200 || xhr.status >= 300) {
            reject(new Error(`下载对账单失败 (${xhr.status})`))
            return
          }
          const disposition = xhr.getResponseHeader('content-disposition') || ''
          const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
          const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1]
          let fileName = plainName || `对账单-${statementId}.xlsx`
          if (encodedName) {
            try { fileName = decodeURIComponent(encodedName) } catch (error) {}
          }
          resolve({ blob: xhr.response, fileName })
        }
        xhr.onerror = () => reject(new Error('下载对账单失败，请检查网络'))
        xhr.ontimeout = () => reject(new Error('下载对账单超时，请重试'))
        xhr.send()
      })
      const objectUrl = URL.createObjectURL(file.blob)
      const link = document.createElement('a')
      try {
        link.href = objectUrl
        link.download = file.fileName
        document.body.appendChild(link)
        link.click()
      } finally {
        link.remove()
        setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
      }
      return success({ fileName: file.fileName })
      // #endif
      // #ifndef H5
      const tempFilePath = await new Promise((resolve, reject) => {
        uni.downloadFile({
          url: caigouUrl(`/api/reconcile/statements/${encodeURIComponent(String(statementId))}/export`),
          header: reconcileDownloadHeaders(),
          timeout: 120000,
          success: (res) => {
            if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
              resolve(res.tempFilePath)
              return
            }
            reject(new Error(`下载对账单失败 (${res.statusCode})`))
          },
          fail: (error) => reject(new Error(error.errMsg || '下载对账单失败'))
        })
      })
      await new Promise((resolve, reject) => {
        uni.openDocument({
          filePath: tempFilePath,
          fileType: 'xlsx',
          showMenu: true,
          success: resolve,
          fail: (error) => reject(new Error(error.errMsg || '打开对账单失败'))
        })
      })
      return success({ tempFilePath })
      // #endif
    } catch (error) {
      return failure(error, '下载对账单失败')
    }
  },

  async searchFlowTraces(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces${buildQuery({ ...params, role_key: ROLE_CONTEXT.key })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '褰撳墠瑙掕壊鏆傛湭鎺ュ叆娴佺▼杩借釜', { data: [] })
    }
  }
}
