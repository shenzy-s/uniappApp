import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from '../../utils/uploadFileCompat'
import { markServiceNetworkFailure, resolveServiceUrl } from '../../utils/serviceEndpoint'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function isGenericInterfaceError(value) {
  const text = normalizeText(value)
  return text.includes('接口异常') || /interface\s+error/i.test(text)
}

function failureFallbackText(fallback) {
  return String(fallback || '操作失败')
    .replace('成功', '失败')
    .replace('已处理', '处理失败')
}

function responseMessage(response, fallback, code) {
  const defaultMessage = Number(code) === API_CODE_SUCCESS ? fallback : failureFallbackText(fallback)
  const message = messageText(response?.msg || response?.message, defaultMessage)
  return isGenericInterfaceError(message) ? defaultMessage : message
}

function buildUrl(path) {
  return resolveServiceUrl('erp', path)
}

function getUploadHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}` } : { Accept: 'application/json' }
}

function normalizeResponse(response, fallback = 'success', defaults = {}) {
  const rawCode = response?.code ?? API_CODE_SUCCESS
  const numericCode = Number(rawCode)
  const code = Number.isFinite(numericCode) ? numericCode : rawCode
  return {
    ...defaults,
    ...response,
    code,
    message: responseMessage(response, fallback, code),
  }
}

function normalizeError(error, fallback, defaults = {}) {
  const rawMessage = messageText(error?.message, fallback)
  const message = /502|bad gateway|econnrefused|proxy request timed out|无法连接|连接失败/i.test(rawMessage)
    ? 'ERP 后端服务未连接或正在重启，请稍后重试'
    : rawMessage
  return {
    code: 500,
    message,
    ...defaults,
  }
}

function parseUploadPayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { message: data }
  }
}

async function uploadFile({ url, filePath, fileName = '', formData = {}, timeout = 600000 }) {
  // 小程序端 uni.uploadFile 无法指定 multipart 文件名，上传的文件名取自临时路径（如 tmp_xxx，
  // 不带扩展名），会导致后端按文件名校验失败；先复制为原文件名再上传。
  const prepared = await prepareNamedWechatUpload(filePath, fileName)
  try {
    const uploadUrl = buildUrl(url)
    const nativeUpload = uploadMultipartFile({
      url: uploadUrl,
      filePath: prepared.filePath,
      fileName,
      name: 'file',
      formData,
      header: getUploadHeader(),
      timeout,
    })
    if (nativeUpload) {
      try {
        return await nativeUpload
      } catch (error) {
        if (!error?.statusCode) markServiceNetworkFailure('erp', uploadUrl)
        throw error
      }
    }
    return await new Promise((resolve, reject) => {
      const options = {
        url: uploadUrl,
        filePath: prepared.filePath,
        name: 'file',
        formData,
        header: getUploadHeader(),
        timeout,
        success: (res) => {
          const statusCode = Number(res.statusCode || 0)
          const payload = parseUploadPayload(res.data)
          if (statusCode >= 200 && statusCode < 300) {
            resolve(payload)
            return
          }
          reject(new Error(payload?.msg || payload?.message || `上传失败 (${statusCode})`))
        },
        fail: (error) => {
          markServiceNetworkFailure('erp', uploadUrl)
          reject(new Error(error?.errMsg || '文件上传失败'))
        },
      }
      if (fileName) options.fileName = fileName
      uni.uploadFile(options)
    })
  } finally {
    await prepared.cleanup()
  }
}

export const designUploadApi = {
  async parse(filePath, sheetType, fileName = '') {
    try {
      const normalizedSheetType = String(sheetType || '').trim().toLowerCase()
      const response = await uploadFile({
        url: '/design/upload/parse',
        filePath,
        fileName,
        timeout: 15 * 60 * 1000,
        formData: {
          sheetType,
          originalFilename: fileName,
          designOrderType: normalizedSheetType === 'stock_prepare' ? 'repair_other' : 'new_model',
          designOrderSubType: '',
        },
      })
      return normalizeResponse(response, '设计上传解析成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '设计上传解析失败', { data: {} })
    }
  },

  async validate(data = {}) {
    try {
      const response = await http.post('/design/upload/ai-check', data, { timeout: TIMEOUT })
      return normalizeResponse(response, '设计上传校验成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '设计上传校验失败', { data: {} })
    }
  },

  async uploadMoldRepair(filePath, fileName = '') {
    try {
      const response = await uploadFile({
        url: '/design/upload/mold-repair',
        filePath,
        fileName,
        formData: { originalFilename: fileName },
      })
      return normalizeResponse(response, '修图改图处理成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '修图改图处理失败', { data: {} })
    }
  },

  // Steel-only: recomputes ERP pricing for the given preview rows.
  async reprice(data = {}) {
    try {
      const response = await http.post('/design/upload/reprice', data, { timeout: TIMEOUT })
      return normalizeResponse(response, '钢料重新核价成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '钢料核价失败，请稍后重试', { data: {} })
    }
  },

  async confirmMoldRepairQuantity(exceptionId, data = {}) {
    try {
      const response = await http.post(
        `/design/upload/mold-repair/${encodeURIComponent(exceptionId)}/quantity/confirm`,
        data,
        { timeout: TIMEOUT }
      )
      return normalizeResponse(response, '新图数量确认成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '新图数量确认失败', { data: {} })
    }
  },

  async confirmMoldRepairOrderLink(data = {}) {
    try {
      const response = await http.post('/design/upload/mold-repair/order-link/confirm', data, { timeout: TIMEOUT })
      return normalizeResponse(response, '修改图纸异常关联确认成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '修改图纸异常关联确认失败', { data: {} })
    }
  },

  async confirmImport(data = {}) {
    try {
      const response = await http.post('/design/upload/confirm-import', data, { timeout: TIMEOUT })
      return normalizeResponse(response, '设计上传提交成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '设计上传提交失败', { data: {} })
    }
  },

  async changeSubmit(data = {}) {
    try {
      const response = await http.post('/design/upload/change-submit', data, { timeout: TIMEOUT })
      return normalizeResponse(response, '设计变更提交成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '设计变更提交失败', { data: {} })
    }
  },

  async getDrawingProcessingStatus(sessionId, includeResult = false) {
    try {
      const query = includeResult ? '?includeResult=true' : ''
      const response = await http.get(`/design/upload/session/${encodeURIComponent(sessionId)}/drawing-status${query}`)
      return normalizeResponse(response, '图纸处理状态读取成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '图纸处理状态读取失败', { data: {} })
    }
  },

  async getSessionResult(sessionId) {
    try {
      const response = await http.get(`/design/upload/session/${encodeURIComponent(sessionId)}/result`)
      return normalizeResponse(response, '设计上传结果读取成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '设计上传结果读取失败', { data: {} })
    }
  },

  async getSessionApprovalLaunchConfig(sessionId, designOrderType = 'new_model') {
    try {
      const response = await http.get(
        `/design/upload/session/${encodeURIComponent(sessionId)}/approval-launch-config?designOrderType=${encodeURIComponent(designOrderType)}`
      )
      return normalizeResponse(response, '审批流程读取成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '审批流程读取失败', { data: {} })
    }
  },

  async rematchNoDrawing(sessionId) {
    try {
      const response = await http.post(`/design/upload/session/${encodeURIComponent(sessionId)}/rematch-no-drawing`, {}, { timeout: 10 * 60 * 1000 })
      return normalizeResponse(response, '无图明细重新匹配成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '无图明细重新匹配失败', { data: {} })
    }
  },

  async getApprovalLaunchConfig(processCode) {
    try {
      const response = await http.get(`/workflow/process/${processCode}/launchConfig`)
      return normalizeResponse(response, '审批流程读取成功', { data: {} })
    } catch (error) {
      return normalizeError(error, '审批流程读取失败', { data: {} })
    }
  },
}
