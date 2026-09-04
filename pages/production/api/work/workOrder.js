import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) {
    throw new Error(fallbackMessage)
  }

  if (res.code == null || res.code === 200) {
    return res
  }

  throw new Error(res.msg || res.message || fallbackMessage)
}

function sanitizeQuery(params) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') {
      next[key] = value
    }
  })
  return next
}

export const workOrderApi = {
  async overview(params = {}) {
    return ensureSuccess(
      await http.get('/production/workOrder/overview', sanitizeQuery(params)),
      '加载工单待办概览失败'
    )
  },

  async bomOverview() {
    return ensureSuccess(
      await http.get('/production/workOrder/bom-overview'),
      '加载工单BOM概览失败'
    )
  },

  async list(params = {}) {
    return ensureSuccess(
      await http.get('/production/workOrder/list', sanitizeQuery(params)),
      '加载生产工单列表失败'
    )
  },

  async get(id) {
    return ensureSuccess(
      await http.get(`/production/workOrder/${encodeURIComponent(id)}`),
      '加载生产工单详情失败'
    )
  },

  async getExecutionDetail(id) {
    return ensureSuccess(
      await http.get(`/production/workOrder/${encodeURIComponent(id)}/execution-detail`),
      '加载工单执行详情失败'
    )
  },

  async getElectronicOrder(id) {
    return ensureSuccess(
      await http.get(`/production/workOrder/${encodeURIComponent(id)}/electronic-order`),
      '加载电子工单失败'
    )
  },

  async candidates(params = {}) {
    return ensureSuccess(
      await http.get('/production/workOrder/candidates', sanitizeQuery(params)),
      '加载可生成工单零件失败'
    )
  },

  async generate(data) {
    return ensureSuccess(
      await http.post('/production/workOrder/generate', data),
      '生成生产工单失败'
    )
  },

  async create(data) {
    return ensureSuccess(
      await http.post('/production/workOrder', data),
      '新增生产工单失败'
    )
  },

  async update(data) {
    return ensureSuccess(
      await http.put('/production/workOrder', data),
      '修改生产工单失败'
    )
  },

  async delete(id) {
    return ensureSuccess(
      await http.delete(`/production/workOrder/${encodeURIComponent(id)}`),
      '删除生产工单失败'
    )
  },

  async getScanDetail(id) {
    return ensureSuccess(
      await http.get(`/scan/work-order/${encodeURIComponent(id)}/detail`),
      '加载电子工单失败'
    )
  },

  async getScanRepairFlow(workOrderId, repairOrderId) {
    return ensureSuccess(
      await http.get(`/scan/work-order/${encodeURIComponent(workOrderId)}/repair/${encodeURIComponent(repairOrderId)}/flow`),
      '加载整修进度失败'
    )
  },

  async submitMaterialAction(data) {
    return ensureSuccess(
      await http.post('/production/workOrder/material-action', data),
      '提交物料动作失败'
    )
  },

  async submitRescheduleRequest(data) {
    return ensureSuccess(
      await http.post('/production/workOrder/reschedule/request', data),
      '提交重排申请失败'
    )
  },

  async archive(data) {
    return ensureSuccess(
      await http.post('/production/workOrder/archive', data),
      '归档工单失败'
    )
  },

  async createRepairFromWorkOrder(data) {
    return ensureSuccess(
      await http.post('/production/workOrder/abnormal/repair', data),
      '发起整修失败'
    )
  }
}
