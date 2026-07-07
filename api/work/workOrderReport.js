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

export const workOrderReportApi = {
  async listFinishedWarehouses(limit = 200) {
    return ensureSuccess(
      await http.get('/system/warehouse/list', {
        pageNum: 1,
        pageSize: limit,
        warehouseType: 5,
        status: 1
      }),
      '加载成品仓库失败'
    )
  },

  async listFinishedInventory(query = {}) {
    return ensureSuccess(
      await http.get('/system/partInventory/list', {
        pageNum: 1,
        pageSize: 1,
        inventoryType: 'finished',
        sourceType: 'production',
        completedOperationText: '最终QC合格',
        ...query
      }),
      '检查成品库存失败'
    )
  },

  async create(data) {
    return ensureSuccess(
      await http.post('/production/workReport', data),
      '工单报工失败'
    )
  }
}
