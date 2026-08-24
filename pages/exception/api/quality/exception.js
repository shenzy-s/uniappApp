import { http } from '../request'
import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
import { uploadMultipartFile } from '../../utils/uploadFileCompat'

export const EXCEPTION_LIST_LIMIT = 500

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function buildUploadUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${base}${suffix}`
}

function getUploadToken() {
  return normalizeText(uni.getStorageSync(STORAGE_KEY_TOKEN))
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

export const exceptionApi = {
  async list(params = {}) {
    return ensureSuccess(
      await http.get('/production/exception/list', sanitizeQuery(params)),
      '加载异常列表失败'
    )
  },

  async centerList(params = {}) {
    return ensureSuccess(
      await http.get('/production/exception/center/list', sanitizeQuery(params)),
      '加载异常中心失败'
    )
  },

  async get(id) {
    return ensureSuccess(
      await http.get(`/production/exception/${encodeURIComponent(id)}`),
      '加载异常详情失败'
    )
  },

  async centerDetail(id) {
    return ensureSuccess(
      await http.get(`/production/exception/center/${encodeURIComponent(id)}`),
      '加载异常中心详情失败'
    )
  },

  async getPartState(params = {}) {
    return ensureSuccess(
      await http.get('/production/exception/part-state/query', sanitizeQuery(params)),
      '查询零件异常状态失败'
    )
  },

  async report(data) {
    return ensureSuccess(
      await http.post('/production/exception', data),
      '异常上报失败'
    )
  },

  async update(data) {
    return ensureSuccess(
      await http.post('/production/exception/update', data),
      '异常处理失败'
    )
  },

  async ensureQualityDispatch(exceptionId) {
    return ensureSuccess(
      await http.post(`/system/repair/quality/from-exception/${encodeURIComponent(exceptionId)}`, {}),
      '生成品质异常处理单失败'
    )
  },

  async listProjects(params = {}) {
    return ensureSuccess(
      await http.get('/system/project/list', sanitizeQuery(params)),
      '加载项目列表失败'
    )
  },

  async listMolds(params = {}) {
    return ensureSuccess(
      await http.get('/system/mold/list', sanitizeQuery(params)),
      '加载模具列表失败'
    )
  },

  async listParts(params = {}) {
    return ensureSuccess(
      await http.get('/system/part/list', sanitizeQuery(params)),
      '加载零件列表失败'
    )
  },

  async listWorkOrders(params = {}) {
    return ensureSuccess(
      await http.get('/production/workOrder/list', sanitizeQuery(params)),
      '加载工单列表失败'
    )
  },

  async listPurchaseOrders(params = {}) {
    return ensureSuccess(
      await http.get('/purchase/order/list', sanitizeQuery(params)),
      '加载采购单列表失败'
    )
  },

  async listPurchaseOrderDetails(orderId) {
    return ensureSuccess(
      await http.get(`/purchase/order/detail/list/${encodeURIComponent(orderId)}`),
      '加载采购单明细失败'
    )
  },

  async listPurchaseDeliveryPlans(params = {}) {
    return ensureSuccess(
      await http.get('/purchase/delivery-plan/list', sanitizeQuery(params)),
      '加载采购交付计划失败'
    )
  },

  async listSupplierDeliveries(params = {}) {
    return ensureSuccess(
      await http.get('/purchase/supplier-delivery/list', sanitizeQuery(params)),
      '加载送货单列表失败'
    )
  },

  async listArrivalConfirms(params = {}) {
    return ensureSuccess(
      await http.get('/purchase/arrival-confirm/list', sanitizeQuery(params)),
      '加载到货签收列表失败'
    )
  },

  async listOutsourceOrders(params = {}) {
    return ensureSuccess(
      await http.get('/system/outsourceOrder/list', sanitizeQuery(params)),
      '加载委外单列表失败'
    )
  },

  async listOutsourceBatches(params = {}) {
    return ensureSuccess(
      await http.get('/system/outsourceBatch/list', sanitizeQuery(params)),
      '加载委外批次列表失败'
    )
  },

  async listRepairs(params = {}) {
    return ensureSuccess(
      await http.get('/system/repair/list', sanitizeQuery(params)),
      '加载整修单列表失败'
    )
  },

  async listDesignChanges(params = {}) {
    return ensureSuccess(
      await http.get('/designChange/apply/list', sanitizeQuery(params)),
      '加载设变单列表失败'
    )
  },

  async listTrialOrders(params = {}) {
    return ensureSuccess(
      await http.get('/trialMold/list', sanitizeQuery(params)),
      '加载试模单列表失败'
    )
  },

  uploadAttachment(filePath, fileName = '') {
    const token = getUploadToken()
    const url = buildUploadUrl('/common/upload')
    const header = token ? { Authorization: `Bearer ${token}` } : {}
    const nativeUpload = uploadMultipartFile({
      url,
      filePath,
      fileName,
      name: 'file',
      formData: fileName ? { fileName } : {},
      header
    })
    if (nativeUpload) return nativeUpload.then(normalizeAttachmentUpload)

    return new Promise((resolve, reject) => {
      const uploadOptions = {
        url,
        filePath,
        name: 'file',
        header,
        success: (res) => {
          try {
            resolve(normalizeAttachmentUpload(res.data))
          } catch (error) {
            reject(error instanceof Error ? error : new Error('附件上传响应解析失败'))
          }
        },
        fail: (error) => {
          reject(new Error(error?.errMsg || '附件上传失败'))
        }
      }
      if (fileName) uploadOptions.formData = { fileName }
      uni.uploadFile(uploadOptions)
    })
  },

  async listSourceLines(params = {}) {
    return ensureSuccess(
      await http.get('/production/exception/source-lines', sanitizeQuery(params)),
      '加载源单明细失败'
    )
  },

  async listDepartments(params = {}) {
    return ensureSuccess(
      await http.get('/system/dept/list', sanitizeQuery(params)),
      '加载部门列表失败'
    )
  },

  async listUsers(params = {}) {
    return ensureSuccess(
      await http.get('/system/user/list', sanitizeQuery(params)),
      '加载用户列表失败'
    )
  }
}
