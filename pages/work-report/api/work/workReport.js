import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function success(data, message = 'success') {
  return {
    code: API_CODE_SUCCESS,
    message,
    data
  }
}

function failure(message) {
  return {
    code: 500,
    message,
    data: null
  }
}

function normalizeDashboardPayload(res, defaultPageSize = 20) {
  const payload = res && typeof res === 'object'
    ? (res.data && typeof res.data === 'object' ? res.data : res)
    : {}
  const rows = Array.isArray(payload.rows) ? payload.rows : []
  return {
    rows,
    total: Number.isFinite(Number(payload.total)) ? Number(payload.total) : rows.length,
    page: Number.isFinite(Number(payload.page)) ? Number(payload.page) : 1,
    pageSize: Number.isFinite(Number(payload.page_size ?? payload.pageSize))
      ? Number(payload.page_size ?? payload.pageSize)
      : defaultPageSize
  }
}

function buildUploadUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}

function getUploadToken() {
  return normalizeText(uni.getStorageSync(STORAGE_KEY_TOKEN))
}

async function submitReport(path, payload) {
  try {
    const result = await http.post(path, payload)
    if (result?.confirmationRequired && result.repairConfirmation) return success(result, result.message)
    if (result?.success === true) return success(result, result.message || '报工提交成功')
    return failure(messageText(result?.message || result?.msg || result?.error, '报工提交失败'))
  } catch (error) {
    return failure(messageText(error?.message, '报工提交失败'))
  }
}

export const workReportApi = {
  async list(limit = 50, pageNum = 1, pageSize = 15) {
    try {
      const params = { limit, pageNum, pageSize }
      const res = await http.get('/production/workReport/mobile/list', params)
      // 后端返回 { rows, total }；旧版本可能只返回 rows 数组，做兼容。
      const rows = Array.isArray(res?.rows) ? res.rows : []
      const total = Number(res?.total ?? rows.length)
      return success({ rows, total }, 'success')
    } catch (error) {
      return failure(messageText(error?.message, '加载工序报工记录失败'))
    }
  },

  async listOrders(query = '', limit = 20) {
    try {
      const params = { limit }
      const queryText = normalizeText(query)
      if (queryText.length > 0) {
        params.q = queryText
      }
      const res = await http.get('/production/workReport/mobile/orders', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, '加载工序节点失败'))
    }
  },

  async listDashboardOrders(query = {}) {
    try {
      const res = await http.get('/scheduling/api/dashboard/orders/', query)
      return success(normalizeDashboardPayload(res, Number(query.page_size ?? query.pageSize ?? 20)), 'success')
    } catch (error) {
      try {
        const keyword = normalizeText(query.q ?? query.search ?? query.keyword)
        const limit = Number(query.page_size ?? query.pageSize ?? 1000) || 1000
        const fallbackQuery = { limit }
        if (keyword) fallbackQuery.q = keyword
        const fallbackRes = await http.get('/production/procedureWorkReport/orders', fallbackQuery)
        return success(normalizeDashboardPayload(fallbackRes, limit), 'success')
      } catch (fallbackError) {
        return failure(messageText(fallbackError?.message || error?.message, '加载工序进度失败'))
      }
    }
  },

  async runDashboardOrderAction(payload) {
    try {
      const res = await http.post('/scheduling/api/dashboard/order-action/', payload)
      if (res?.code == null || res.code === API_CODE_SUCCESS) {
        return success(res?.data ?? res, 'success')
      }
      return failure(messageText(res?.msg || res?.message, '工序动作执行失败'))
    } catch (error) {
      return failure(messageText(error?.message, '工序动作执行失败'))
    }
  },

  async changeDashboardMoldDueAndReplan(payload) {
    try {
      const res = await http.post('/scheduling/api/dashboard/mold-due-replan/', payload)
      if (res?.code != null && res.code !== API_CODE_SUCCESS) {
        return failure(messageText(res?.msg || res?.message, '更改模具交期并重排失败'))
      }
      const data = res?.data ?? res
      if (data?.success === false) {
        return failure(messageText(data?.message, '更改模具交期并重排失败'))
      }
      return success(data, messageText(data?.message, '模具交期已更新并完成重排'))
    } catch (error) {
      return failure(messageText(error?.message, '更改模具交期并重排失败'))
    }
  },

  async outsourceDashboardOrder(payload) {
    try {
      const res = await http.post('/scheduling/api/machine-schedule/outsource/', payload)
      if (res?.code == null || res.code === API_CODE_SUCCESS) {
        return success(res?.data ?? res, 'success')
      }
      return failure(messageText(res?.msg || res?.message, '工序委外失败'))
    } catch (error) {
      return failure(messageText(error?.message, '工序委外失败'))
    }
  },

  async save(payload) {
    return submitReport('/scheduling/api/work-reports/', payload)
  },

  /** 报工工作台「选取图纸」：按模具号/零件号检索拆图图纸文件（数据库+目录合并） */
  async listPartDrawingFiles(query = {}) {
    try {
      const params = {}
      const moldText = normalizeText(query.moldCode ?? query.mold_code)
      const partText = normalizeText(query.partCode ?? query.part_code)
      if (moldText.length > 0) params.mold_code = moldText
      if (partText.length > 0) params.part_code = partText
      const res = await http.get('/entrust/drawing/part-files', params)
      const rows = Array.isArray(res?.data) ? res.data : (Array.isArray(res?.rows) ? res.rows : [])
      return success(rows, 'success')
    } catch (error) {
      return failure(messageText(error?.message, '图纸检索失败'))
    }
  },

  /** 报工工作台「选取图纸」：读拆图零件图里的二维码内容（模具号/零件号/工艺代号） */
  async readDrawingQrContent(query = {}) {
    try {
      const params = {}
      const moldText = normalizeText(query.moldCode ?? query.mold_code)
      const partText = normalizeText(query.partCode ?? query.part_code)
      if (moldText.length > 0) params.mold_code = moldText
      if (partText.length > 0) params.part_code = partText
      const res = await http.get('/entrust/drawing/qr-content', params)
      // 后端返回 { code:200, msg, data:{ ok, moldNo, partNo, route, raw, format, message } }
      const qr = res?.data ?? res ?? {}
      return success(qr, 'success')
    } catch (error) {
      return failure(messageText(error?.message, '读取图纸二维码失败'))
    }
  },

  /** 报工工作台：按模具号/零件号判定数据源阶段（work_order / cost_sheet / drawing） */
  async fetchScanContext(query = {}) {
    try {
      const params = {}
      const moldText = normalizeText(query.moldNo ?? query.mold_no)
      const partText = normalizeText(query.partNo ?? query.part_no)
      if (moldText.length > 0) params.moldNo = moldText
      if (partText.length > 0) params.partNo = partText
      const businessTypeText = normalizeText(query.businessType ?? query.business_type)
      if (businessTypeText.length > 0) params.businessType = businessTypeText
      const res = await http.get('/scheduling/api/work-reports/scan-context', params)
      // 后端返回 { success:true, data:{ stage, moldNo, partNo, moldBusinessType, workOrders, processes, stageHint } }
      const data = res?.data ?? res
      if (!data?.stage || res?.success === false) return failure(res?.msg || res?.message || '读取报工上下文失败')
      return success(data)
    } catch (error) {
      return failure(messageText(error?.message, '读取报工上下文失败'))
    }
  },

  /** 报工台模具号下拉候选：支持关键字模糊筛选，也可留空取最近可报工模具 */
  async fetchMoldOptions(query = {}) {
    try {
      const params = {}
      const businessType = normalizeText(query.businessType ?? query.business_type)
      if (businessType) params.businessType = businessType
      const keywordText = normalizeText(query.keyword)
      if (keywordText) params.keyword = keywordText
      if (Number(query.limit) > 0) params.limit = Number(query.limit)
      const res = await http.get('/scheduling/api/work-reports/mold-options', params)
      const rows = res?.rows ?? res?.data?.rows
      if (res?.success === false || !Array.isArray(rows)) return failure(res?.msg || res?.message || '候选接口返回异常')
      return success(rows)
    } catch (error) {
      return failure(messageText(error?.message, '读取模具号候选失败'))
    }
  },

  /** 报工台零件号下拉候选：按模具号与业务类型返回，支持关键字模糊筛选 */
  async fetchPartOptions(query = {}) {
    try {
      const params = {}
      const moldText = normalizeText(query.moldNo ?? query.mold_no)
      if (moldText) params.moldNo = moldText
      const keywordText = normalizeText(query.keyword)
      if (keywordText) params.keyword = keywordText
      const businessTypeText = normalizeText(query.businessType ?? query.business_type)
      if (businessTypeText) params.businessType = businessTypeText
      if (Number(query.limit) > 0) params.limit = Number(query.limit)
      const res = await http.get('/scheduling/api/work-reports/part-options', params)
      const rows = res?.rows ?? res?.data?.rows
      if (res?.success === false || !Array.isArray(rows)) return failure(res?.msg || res?.message || '候选接口返回异常')
      return success(rows)
    } catch (error) {
      return failure(messageText(error?.message, '读取零件号候选失败'))
    }
  },

  /**
   * 工艺调整历史记录：跨工单分页，可按 new_mold / repair_modify 筛选。
   * 后端返回 { success, total, pageNum, pageSize, hasMore, rows[] }。
   */
  async fetchRouteAdjustmentHistory(query = {}) {
    try {
      const params = {
        pageNum: Number(query.pageNum) > 0 ? Number(query.pageNum) : 1,
        pageSize: Number(query.pageSize) > 0 ? Number(query.pageSize) : 10,
      }
      const businessType = normalizeText(query.businessType)
      if (businessType) params.businessType = businessType
      const keywordText = normalizeText(query.keyword)
      if (keywordText) params.keyword = keywordText
      const res = await http.get('/scheduling/api/route-adjustment/history-list/', params)
      const data = res?.data ?? res ?? {}
      const rows = Array.isArray(data.rows) ? data.rows : []
      return success(
        {
          rows,
          total: Number(data.total) || 0,
          pageNum: Number(data.pageNum) || params.pageNum,
          pageSize: Number(data.pageSize) || params.pageSize,
          hasMore: Boolean(data.hasMore),
        },
        'success',
      )
    } catch (error) {
      return failure(messageText(error?.message, '读取工艺调整历史失败'))
    }
  },

  /** 排产前报工（核算清单尚未转正式工单，转正后自动回填） */
  async fetchReportWorkers() {
    const res = await http.get('/scheduling/api/worker-config/workers/')
    return res?.workers ?? res?.data?.workers ?? res?.rows ?? []
  },

  async fetchMachineOptions(processCode = '', selectedMachine = '') {
    try {
      const params = {}
      if (normalizeText(processCode)) params.processCode = normalizeText(processCode)
      if (normalizeText(selectedMachine)) params.selectedMachine = normalizeText(selectedMachine)
      const res = await http.get('/scheduling/api/work-reports/machine-options', params)
      const rows = res?.rows ?? res?.data?.rows
      if (res?.success === false || !Array.isArray(rows)) return failure(res?.msg || res?.message || '候选接口返回异常')
      const result = success(rows)
      result.selectedMachine = res?.selectedMachine ?? res?.data?.selectedMachine ?? null
      return result
    } catch (error) {
      return failure(messageText(error?.message, '读取可用机台失败'))
    }
  },

  async createPreScheduleReport(payload) {
    return submitReport('/scheduling/api/work-reports/pre-schedule/', payload)
  },

  uploadImage(filePath) {
    return new Promise((resolve, reject) => {
      const token = getUploadToken()
      uni.uploadFile({
        url: buildUploadUrl('/common/upload'),
        filePath,
        name: 'file',
        header: token ? { Authorization: `Bearer ${token}` } : {},
        success: (res) => {
          try {
            const data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
            if (data?.code === API_CODE_SUCCESS && normalizeText(data?.fileName)) {
              resolve({
                fileName: data.fileName,
                url: data.url || buildUploadUrl(data.fileName)
              })
              return
            }
            reject(new Error(messageText(data?.msg || data?.message, '图片上传失败')))
          } catch (error) {
            reject(new Error('图片上传响应解析失败'))
          }
        },
        fail: (error) => {
          reject(new Error(messageText(error?.errMsg, '图片上传失败')))
        }
      })
    })
  }
}
