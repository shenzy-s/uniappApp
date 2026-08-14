import { BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT, API_CODE_TOKEN_EXPIRED, STORAGE_KEY_USER_INFO } from '../../constants/app'
import { http } from '../request'
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from '../../utils/uploadFileCompat'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function authHeader(accept = 'application/json') {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = { Accept: accept }
  if (hasText(token)) header.Authorization = `Bearer ${token}`
  return header
}

function handleExpiredSession() {
  uni.removeStorageSync(STORAGE_KEY_TOKEN)
  uni.removeStorageSync(STORAGE_KEY_USER_INFO)
  uni.redirectTo({ url: '/pages/login/login' })
}

function erpUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  if (path.startsWith('http')) return path
  const normalizedPath = String(path || '').replace(/^\/(?:dev-api|prod-api)(?=\/)/, '')
  return `${base}${normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`}`
}

function responseMessage(payload, fallback) {
  if (Array.isArray(payload?.detail)) {
    const message = payload.detail
      .map((item) => {
        if (!item || typeof item !== 'object') return String(item || '').trim()
        const loc = Array.isArray(item.loc) ? item.loc.filter((part) => part !== 'body').join('.') : ''
        const msg = String(item.msg || item.message || item.detail || '').trim()
        return [loc, msg].filter(Boolean).join(': ')
      })
      .filter(Boolean)
      .join('; ')
    if (message) return message
  }
  return String(payload?.msg || payload?.message || payload?.detail || fallback || '').trim()
}

function normalizeErpResponse(res, fallback) {
  if (res == null) throw new Error(fallback)
  if (res.code == null || Number(res.code) === 200) return res.data !== undefined ? res.data : res
  throw new Error(responseMessage(res, fallback))
}

function parseUploadPayload(value) {
  if (typeof value !== 'string') return value || {}
  try {
    return JSON.parse(value)
  } catch (error) {
    return { message: value }
  }
}

function readDownloadedError(res, path) {
  return new Promise((resolve) => {
    const fallback = `文件下载失败 (${Number(res?.statusCode || 0) || '-'})`
    const fallbackWithPath = `${fallback}：${path}`
    const filePath = res?.tempFilePath || res?.filePath
    const fs = typeof uni.getFileSystemManager === 'function' ? uni.getFileSystemManager() : null
    if (!filePath || !fs?.readFile) {
      resolve(fallbackWithPath)
      return
    }
    fs.readFile({
      filePath,
      encoding: 'utf8',
      success: (file) => {
        const payload = parseUploadPayload(file?.data)
        const message = responseMessage(payload, fallback) || fallback
        resolve(`${message}：${path}`)
      },
      fail: () => resolve(fallbackWithPath)
    })
  })
}

async function uploadXlsx(path, filePath, fileName) {
  const prepared = await prepareNamedWechatUpload(filePath, fileName)
  const url = erpUrl(path)
  const header = authHeader()
  try {
    const nativeUpload = uploadMultipartFile({
      url,
      filePath: prepared.filePath,
      fileName,
      name: 'file',
      header,
      timeout: 120000,
    })
    if (nativeUpload) return await nativeUpload
    return await new Promise((resolve, reject) => {
      const options = {
        url,
        name: 'file',
        header,
        timeout: 120000,
        success: (res) => {
          const statusCode = Number(res.statusCode || 0)
          const payload = parseUploadPayload(res.data)
          if (statusCode >= 200 && statusCode < 300) {
            resolve(payload)
            return
          }
          if (statusCode === API_CODE_TOKEN_EXPIRED) handleExpiredSession()
          reject(new Error(responseMessage(payload, `核价附件上传失败 (${statusCode || '-'})`)))
        },
        fail: (error) => reject(new Error(error?.errMsg || '核价附件上传失败'))
      }
      if (typeof plus !== 'undefined') {
        options.files = [{ name: 'file', uri: prepared.filePath }]
      } else {
        options.filePath = prepared.filePath
        options.fileName = fileName
      }
      uni.uploadFile(options)
    })
  } finally {
    await prepared.cleanup()
  }
}

function downloadErpFile(path) {
  return new Promise((resolve, reject) => {
    const url = erpUrl(path)
    uni.downloadFile({
      url,
      header: authHeader('*/*'),
      timeout: 120000,
      success: (res) => {
        const statusCode = Number(res.statusCode || 0)
        if (statusCode >= 200 && statusCode < 300 && (res.tempFilePath || res.filePath)) {
          resolve(res.tempFilePath || res.filePath)
          return
        }
        if (statusCode === API_CODE_TOKEN_EXPIRED) handleExpiredSession()
        readDownloadedError(res, path).then((message) => reject(new Error(message)))
      },
      fail: (error) => reject(new Error(`${error?.errMsg || '文件下载失败'}：${path}`))
    })
  })
}

export const attachedOrderCostingApi = {
  async getTodo(todoId) {
    return normalizeErpResponse(
      await http.get(`/purchase/attached-order-costing/todo/${encodeURIComponent(String(todoId))}`),
      '读取附图方料核价任务失败'
    )
  },

  async parse(taskId, filePath, fileName) {
    return normalizeErpResponse(
      await uploadXlsx(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/parse`, filePath, fileName),
      '核价附件解析失败'
    )
  },

  async resolveIssue(taskId, data = {}) {
    return normalizeErpResponse(
      await http.post(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/resolve-issue`, data, { timeout: Math.max(TIMEOUT, 120000) }),
      '处理核价识别问题失败'
    )
  },

  async confirm(taskId, data = {}) {
    return normalizeErpResponse(
      await http.post(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/confirm`, data, { timeout: Math.max(TIMEOUT, 120000) }),
      '确认核价失败'
    )
  },

  async returnTask(taskId, data = {}) {
    return normalizeErpResponse(
      await http.post(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/return`, data, { timeout: Math.max(TIMEOUT, 120000) }),
      '退回核价任务失败'
    )
  },

  downloadPackage(taskId) {
    return downloadErpFile(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/download-package`)
  },

  downloadTemplate(taskId) {
    return downloadErpFile(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/download-template`)
  },

  downloadAttachment(taskId, attachmentId) {
    return downloadErpFile(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/attachments/${encodeURIComponent(String(attachmentId))}/download`)
  },

  downloadDetailDrawing(taskId, detailId) {
    return downloadErpFile(`/purchase/attached-order-costing/${encodeURIComponent(String(taskId))}/details/${encodeURIComponent(String(detailId))}/drawing/download`)
  },

  downloadByUrl(url) {
    return downloadErpFile(url)
  }
}
