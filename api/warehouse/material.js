import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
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

export const warehouseMaterialApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/system/material/list', cleanQuery(query)),
      '加载物料列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/system/material/${encodeURIComponent(id)}`),
      '加载物料详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/material', data),
      '新增物料失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/material', data),
      '修改物料失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/system/material/${encodeURIComponent(ids)}`),
      '删除物料失败'
    )
  },

  enable(id) {
    return executeRequest(
      () => http.post(`/system/material/${encodeURIComponent(id)}/enable`),
      '启用物料失败'
    )
  },

  disable(id, reason = '') {
    return executeRequest(
      () => http.post(`/system/material/${encodeURIComponent(id)}/disable`, { reason }),
      '停用物料失败'
    )
  },

  listFlows(query = {}) {
    return executeRequest(
      () => http.get('/material/stock-flow/list', cleanQuery(query)),
      '加载物料流水失败',
      { rows: [], total: 0 }
    )
  },

  addSteelRequirement(data) {
    return executeRequest(
      () => http.post('/system/materialRequirement', data),
      '新增钢料失败'
    )
  },

  listRequirements(query = {}) {
    return executeRequest(
      () => http.get('/system/materialRequirement/list', cleanQuery(query)),
      '加载钢料需求失败',
      { data: [] }
    )
  },

  removeRequirements(ids) {
    return executeRequest(
      () => http.delete(`/system/materialRequirement/${encodeURIComponent(ids)}`),
      '删除钢料需求失败'
    )
  },

  listMolds(query = {}) {
    return executeRequest(
      () => http.get('/system/mold/list', cleanQuery(query)),
      '加载模具列表失败',
      { rows: [], total: 0 }
    )
  },

  listParts(query = {}) {
    return executeRequest(
      () => http.get('/system/part/list', cleanQuery(query)),
      '加载零件列表失败',
      { rows: [], total: 0 }
    )
  },

  listSupplierPartnerOptions() {
    return executeRequest(
      () => http.get('/system/material/supplier/partner-options'),
      '加载默认供应商失败',
      { data: [] }
    )
  },

  scanOrphans() {
    return executeRequest(
      () => http.get('/system/material/cleanup/orphans'),
      '扫描脏数据失败',
      { data: {} }
    )
  },

  previewCleanup(query = {}) {
    return executeRequest(
      () => http.get('/system/material/cleanup/preview', cleanQuery(query)),
      '加载脏数据预览失败',
      { data: [] }
    )
  },

  hardDeleteDirty(materialIds = []) {
    return executeRequest(
      () => http.post('/system/material/cleanup/hard-delete', { materialIds }),
      '清理脏数据失败'
    )
  },
}
