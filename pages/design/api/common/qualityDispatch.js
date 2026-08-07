import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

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
      const payload = await http.get(`/system/repair/${encodeURIComponent(repairOrderId)}/quality/context`)
      return success(payload, '品质分发详情读取成功')
    } catch (error) {
      return failure(error, '品质分发详情读取失败')
    }
  },

  async submitSolution(repairOrderId, data = {}) {
    try {
      const payload = await http.post(`/system/repair/${encodeURIComponent(repairOrderId)}/quality/solution`, data)
      return success(payload, '解决方法提交成功')
    } catch (error) {
      return failure(error, '解决方法提交失败')
    }
  },

  async confirm(repairOrderId, data = {}) {
    try {
      const payload = await http.post(`/system/repair/${encodeURIComponent(repairOrderId)}/quality/confirm`, data)
      return success(payload, '方案确认成功')
    } catch (error) {
      return failure(error, '方案确认失败')
    }
  }
}
