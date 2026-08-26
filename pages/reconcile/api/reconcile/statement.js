import { BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      next[key] = value
    }
  })
  return next
}

function buildUrl(path) {
  return `${BASE_URL}${path}`
}

function formBody(data = {}) {
  return Object.keys(data)
    .filter((key) => data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
    .join('&')
}

function authHeader(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}`, ...extra } : { Accept: 'application/json', ...extra }
}

function parsePayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { msg: data }
  }
}

function transportErrorMessage(statusCode, fallbackMessage) {
  if (Number(statusCode) === 502) return '业务系统暂时无法连接'
  if (Number(statusCode) === 504) return '业务系统请求超时'
  return fallbackMessage
}

function responseFilename(headers = {}, fallback = '') {
  const disposition = headers?.get?.('content-disposition')
    || headers?.['content-disposition']
    || headers?.['Content-Disposition']
    || ''
  const encoded = String(disposition).match(/filename\*=UTF-8''([^;]+)/i)?.[1]
  if (encoded) {
    try {
      return decodeURIComponent(encoded)
    } catch (error) {}
  }
  const plain = String(disposition).match(/filename="?([^";]+)"?/i)?.[1]
  return String(plain || fallback || '').trim()
}

function downloadFile(path, options = {}) {
  const url = path.startsWith('http') ? path : buildUrl(path)
  const method = String(options.method || 'POST').toUpperCase()
  const data = options.data || {}
  const jsonBody = options.jsonBody === true
  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, url, true)
      xhr.responseType = 'blob'
      const headers = method === 'POST'
        ? authHeader({ 'Content-Type': jsonBody ? 'application/json' : 'application/x-www-form-urlencoded' })
        : authHeader()
      Object.keys(headers).forEach((key) => xhr.setRequestHeader(key, headers[key]))
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const tempFilePath = URL.createObjectURL(xhr.response)
          resolve({
            tempFilePath,
            fileName: responseFilename({ 'content-disposition': xhr.getResponseHeader('content-disposition') }, options.fileName)
              || `statement_export_${Date.now()}.xlsx`,
            isObjectUrl: true,
          })
          return
        }
        let message = transportErrorMessage(xhr.status, `file export failed (${xhr.status || 'unknown'})`)
        try {
          const text = await xhr.response.text()
          const payload = parsePayload(text)
          message = payload?.msg || payload?.message || message
        } catch (error) {}
        const error = new Error(message)
        error.statusCode = Number(xhr.status) || 0
        reject(error)
      }
      xhr.onerror = () => {
        const error = new Error('file export failed')
        error.statusCode = 0
        reject(error)
      }
      xhr.send(method === 'POST' ? (jsonBody ? JSON.stringify(data) : formBody(data)) : undefined)
    })
  }
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method,
      data: method === 'POST' ? (jsonBody ? data : formBody(data)) : data,
      header: method === 'POST'
        ? authHeader({ 'Content-Type': jsonBody ? 'application/json' : 'application/x-www-form-urlencoded' })
        : authHeader(),
      responseType: 'arraybuffer',
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.data) {
          resolve({
            data: res.data,
            fileName: responseFilename(res.header, options.fileName) || `statement_export_${Date.now()}.xlsx`,
          })
          return
        }
        const error = new Error(transportErrorMessage(res.statusCode, `file export failed (${res.statusCode || 'unknown'})`))
        error.statusCode = Number(res.statusCode) || 0
        reject(error)
      },
      fail: (error) => {
        const message = /timeout|超时/i.test(String(error?.errMsg || ''))
          ? '业务系统请求超时'
          : (error?.errMsg || 'file export failed')
        const next = new Error(message)
        next.statusCode = /timeout|超时/i.test(String(error?.errMsg || '')) ? 504 : 0
        reject(next)
      }
    })
  })
}

function uploadFile(path, filePath, fileName = '') {
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: buildUrl(path),
      filePath,
      name: 'file',
      formData: fileName ? { fileName } : {},
      header: authHeader(),
      timeout: 120000,
      success: (res) => {
        const payload = parsePayload(res.data)
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300) {
          try {
            resolve(ensureSuccess(payload, '附件上传失败'))
          } catch (error) {
            reject(error)
          }
          return
        }
        const error = new Error(transportErrorMessage(
          res.statusCode,
          payload?.msg || payload?.message || `附件上传失败 (${res.statusCode || 'unknown'})`
        ))
        error.statusCode = Number(res.statusCode) || 0
        reject(error)
      },
      fail: (error) => {
        const message = /timeout|超时/i.test(String(error?.errMsg || '')) ? '业务系统请求超时' : (error?.errMsg || '附件上传失败')
        const next = new Error(message)
        next.statusCode = /timeout|超时/i.test(String(error?.errMsg || '')) ? 504 : 0
        reject(next)
      }
    })
  })
}

export const reconcileStatementApi = {
  async list(params = {}, supplierMode = false) {
    const url = supplierMode ? '/reconcile/statement/supplier/list' : '/reconcile/statement/list'
    return ensureSuccess(await http.get(url, cleanQuery(params)), '加载对账单失败')
  },

  async detail(statementId, supplierMode = false, params = {}) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(await http.get(`${prefix}/${encodeURIComponent(statementId || '')}`, cleanQuery(params)), '加载对账明细失败')
  },

  async detailByNo(statementNo, supplierMode = false, params = {}) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(
      await http.get(`${prefix}/by-no/${encodeURIComponent(String(statementNo || '').trim())}`, cleanQuery(params)),
      '加载对账明细失败'
    )
  },

  async continuation(statementId, supplierMode = false, params = {}) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(
      await http.get(`${prefix}/${encodeURIComponent(statementId || '')}/continuation`, cleanQuery(params)),
      '读取对账续办状态失败'
    )
  },

  async timeline(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(
      await http.get(`${prefix}/${encodeURIComponent(statementId || '')}/timeline`),
      '读取对账时间线失败'
    )
  },

  async detailDocumentChain(statementId, detailId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(
      await http.get(`${prefix}/${encodeURIComponent(statementId || '')}/details/${encodeURIComponent(detailId || '')}/document-chain`),
      '读取明细单据链失败'
    )
  },

  async ledgerDocumentChain(ledgerId) {
    return ensureSuccess(
      await http.get(`/reconcile/statement/ledger/${encodeURIComponent(ledgerId || '')}/document-chain`),
      '读取候选流水单据链失败'
    )
  },

  async ledgerDocumentChains(ledgerIds = []) {
    const ids = [...new Set((Array.isArray(ledgerIds) ? ledgerIds : [ledgerIds])
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0))]
    if (!ids.length) return []
    return Promise.all(ids.map((ledgerId) => this.ledgerDocumentChain(ledgerId)))
  },

  async scrapUsageRecords(params = {}) {
    return ensureSuccess(
      await http.get('/material/scrap/usage-record/list', cleanQuery(params)),
      '加载闲置料使用记录失败'
    )
  },

  async scrapUsageRecordDetail(decisionId) {
    return ensureSuccess(
      await http.get(`/material/scrap/usage-record/${encodeURIComponent(decisionId || '')}`),
      '加载闲置料使用追溯失败'
    )
  },

  async candidates(params = {}) {
    return ensureSuccess(await http.get('/reconcile/statement/candidates', cleanQuery(params)), '加载未对账明细失败')
  },

  async candidateMonths(params = {}) {
    return ensureSuccess(await http.get('/reconcile/statement/candidate-months', cleanQuery(params)), '加载可对账月份失败')
  },

  async candidateCompanies() {
    return ensureSuccess(await http.get('/reconcile/statement/candidate-companies'), '加载对账单位失败')
  },

  async launchBootstrap(params = {}) {
    return ensureSuccess(
      await http.get('/reconcile/statement/launch-bootstrap', cleanQuery(params)),
      '加载对账发起数据失败'
    )
  },

  async detailReviews(statementId, detailId) {
    return ensureSuccess(
      await http.get(`/reconcile/statement/${encodeURIComponent(statementId || '')}/details/${encodeURIComponent(detailId || '')}/reviews`),
      '加载明细确认记录失败'
    )
  },

  async saveDetailReview(statementId, detailId, data = {}) {
    return ensureSuccess(
      await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/details/${encodeURIComponent(detailId || '')}/review`, data),
      '保存明细确认失败'
    )
  },

  async confirm(statementId, data = {}) {
    return ensureSuccess(
      await http.put(`/reconcile/statement/supplier/${encodeURIComponent(statementId || '')}/confirm`, data),
      '确认对账单失败'
    )
  },

  async dispute(statementId, data = {}) {
    return ensureSuccess(
      await http.post(`/reconcile/statement/supplier/${encodeURIComponent(statementId || '')}/dispute`, data),
      '提交对账异议失败'
    )
  },

  async handleDispute(statementId, data = {}) {
    return ensureSuccess(
      await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/dispute/handle`, data),
      '处理对账异议失败'
    )
  },

  async cancel(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/cancel`), '作废对账单失败')
  },

  async withdrawPublication(statementId, data = {}) {
    return ensureSuccess(
      await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/publication/withdraw`, data),
      '撤回对外发布失败'
    )
  },

  async preview(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/preview', data), '预览对账单失败')
  },

  async generate(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/generate', data), '生成对账单失败')
  },

  async launchConfig(processCode) {
    return ensureSuccess(
      await http.get(`/workflow/process/${encodeURIComponent(processCode || '')}/launchConfig`),
      '读取审批流程失败'
    )
  },

  async listMolds(params = {}) {
    return ensureSuccess(await http.get('/system/mold/list', cleanQuery(params)), '加载模具列表失败')
  },

  async listAssemblies(params = {}) {
    return ensureSuccess(await http.get('/system/assembly/list', cleanQuery(params)), '加载组装单列表失败')
  },

  exportPath(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return `${prefix}/${encodeURIComponent(statementId || '')}/export`
  },

  async downloadExport(statementId, supplierMode = false, filename = '') {
    return downloadFile(this.exportPath(statementId, supplierMode), {
      method: 'POST',
      fileName: filename || `statement_${statementId || Date.now()}.xlsx`
    })
  },

  async downloadPreview(data = {}, filename = '') {
    return downloadFile('/reconcile/statement/preview/export', {
      method: 'POST',
      data,
      jsonBody: true,
      fileName: filename || `statement_preview_${Date.now()}.xlsx`
    })
  },

  async uploadAttachment(filePath, fileName = '') {
    return uploadFile('/common/upload', filePath, fileName)
  },
}
