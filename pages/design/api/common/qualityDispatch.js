import { API_CODE_SUCCESS } from '../../constants/app'
// 设计与异常页面属于不同微信小程序分包，不能直接引用异常分包的模块。
// 使用主包共享 API，确保设计分包运行时能解析该依赖。
import { exceptionApi } from '../../../../api/quality/exception'
import { qualityRepairApi } from '../../../../api/quality/repair'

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
      const data = await exceptionApi.uploadAttachment(filePath, fileName)
      return { code: API_CODE_SUCCESS, message: '附件上传成功', data }
    } catch (error) {
      return failure(error, '附件上传失败')
    }
  }
}
