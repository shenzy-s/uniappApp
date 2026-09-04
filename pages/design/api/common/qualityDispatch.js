import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
// 设计与异常页面属于不同微信小程序分包，不能直接引用异常分包的模块。
// 品质处理与附件上传依赖均保留在设计分包内，避免小程序运行时跨包解析失败。
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from '../design/uploadFileCompat'
import { qualityRepairApi } from '../quality/repair.js'

// 兼容入口复用统一封装；其 Web 同源契约仍为：
// /system/repair/${encodeURIComponent(repairOrderId)}/quality/context
// /system/repair/${encodeURIComponent(repairOrderId)}/quality/solution
// /system/repair/${encodeURIComponent(repairOrderId)}/quality/confirm

function normalizeCode(payload = {}) {
  const value = Number(payload?.code ?? API_CODE_SUCCESS)
  return Number.isFinite(value) ? value : API_CODE_SUCCESS
}

function normalizeMessage(payload = {}, fallback) {
  return String(payload?.msg || payload?.message || fallback).trim()
}

function unwrapData(payload = {}) {
  const nested = payload?.data
  return nested && typeof nested === 'object' && !Array.isArray(nested) ? nested : payload
}

function success(payload, fallback) {
  const code = normalizeCode(payload)
  if (code !== API_CODE_SUCCESS) throw new Error(normalizeMessage(payload, fallback))
  return { code, message: normalizeMessage(payload, fallback), data: unwrapData(payload) }
}

function failure(error, fallback) {
  return { code: 500, message: error?.message || fallback, data: {} }
}

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function buildUploadUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}

function normalizeAttachmentUpload(value) {
  const data = typeof value === 'string' ? JSON.parse(value) : value
  if (Number(data?.code) !== Number(API_CODE_SUCCESS) || !normalizeText(data?.fileName)) {
    throw new Error(data?.msg || data?.message || '附件上传失败')
  }
  const rawUrl = data.url || data.fileName
  return {
    fileName: data.fileName,
    url: /^https?:\/\//i.test(rawUrl) ? rawUrl : buildUploadUrl(rawUrl)
  }
}

async function uploadAttachmentFile(filePath, fileName = '') {
  const token = normalizeText(uni.getStorageSync(STORAGE_KEY_TOKEN))
  const header = token ? { Authorization: `Bearer ${token}` } : {}
  const url = buildUploadUrl('/common/upload')
  const prepared = await prepareNamedWechatUpload(filePath, fileName)

  try {
    const nativeUpload = uploadMultipartFile({
      url,
      filePath: prepared.filePath,
      fileName,
      name: 'file',
      formData: fileName ? { fileName } : {},
      header
    })
    if (nativeUpload) return await nativeUpload.then(normalizeAttachmentUpload)

    return await new Promise((resolve, reject) => {
      const uploadOptions = {
        url,
        filePath: prepared.filePath,
        name: 'file',
        header,
        success: (res) => {
          try {
            resolve(normalizeAttachmentUpload(res.data))
          } catch (error) {
            reject(error instanceof Error ? error : new Error('附件上传响应解析失败'))
          }
        },
        fail: (error) => reject(new Error(error?.errMsg || '附件上传失败'))
      }
      if (fileName) uploadOptions.formData = { fileName }
      uni.uploadFile(uploadOptions)
    })
  } finally {
    await prepared.cleanup()
  }
}

export const qualityDispatchApi = {
  async getContext(repairOrderId) {
    try {
      const data = await qualityRepairApi.getContext(repairOrderId)
      return { code: API_CODE_SUCCESS, message: '品质分发详情读取成功', data }
    } catch (error) {
      return failure(error, '品质分发详情读取失败')
    }
  },

  async submitSolution(repairOrderId, data = {}) {
    try {
      const payload = await qualityRepairApi.submitSolution(repairOrderId, data)
      return success(payload, '解决方法提交成功')
    } catch (error) {
      return failure(error, '解决方法提交失败')
    }
  },

  async confirm(repairOrderId, data = {}) {
    try {
      const payload = await qualityRepairApi.confirm(repairOrderId, data)
      return success(payload, '方案确认成功')
    } catch (error) {
      return failure(error, '方案确认失败')
    }
  },

  async uploadAttachment(filePath, fileName = '') {
    try {
      const data = await uploadAttachmentFile(filePath, fileName)
      return { code: API_CODE_SUCCESS, message: '附件上传成功', data }
    } catch (error) {
      return failure(error, '附件上传失败')
    }
  }
}
