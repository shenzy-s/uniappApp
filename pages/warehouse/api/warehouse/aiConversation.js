import { normalizeHandoffConfirmation, confirmFinishedInboundBatch } from '../../../../utils/handoffConfirmation'
import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

const ROLE_CONTEXT = {
  key: 'warehouse_user',
  label: '仓库人员',
  title: '仓库人员常驻会话'
}

const ROLE_LABELS = {
  buyer: '采购人员',
  purchase_user: '采购人员',
  purchase_manager: '采购主管',
  outsource_manager: '委外主管',
  'outsource-manager': '委外主管',
  outsource_supervisor: '委外主管',
  production_outsource_manager: '委外主管',
  production_planner: '排产人员',
  production_user: '排产人员',
  design_user: '设计人员',
  design_approver: '设计主管',
  design_manager: '设计主管',
  warehouse: '仓库人员',
  warehouse_user: '仓库人员',
  'warehouse-user': '仓库人员',
  supplier: '供应商',
  processor: '加工方',
  quality: '品质人员',
  quality_user: '品质人员'
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function reconcileDownloadHeaders() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }
  return header
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const detail = res.data?.detail
        const message = detail?.message || detail || res.data?.message || res.data?.msg || `CAI_GOU 请求失败 (${res.statusCode})`
        const error = new Error(String(message))
        error.statusCode = res.statusCode
        error.code = detail?.code || res.data?.code || res.data?.errorCode || res.data?.error_code || null
        reject(error)
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function success(data, defaults = {}) {
  return {
    code: 200,
    message: 'success',
    ...defaults,
    data
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: error?.message || fallback,
    ...defaults
  }
}

function erpActionResponse(response, fallback) {
  return {
    code: response?.code ?? 200,
    message: response?.msg || response?.message || fallback,
    data: response?.data ?? response
  }
}

function arrivalConfirmDetails(detail = {}) {
  const rows = Array.isArray(detail.details)
    ? detail.details
    : (Array.isArray(detail.deliveryDetails) ? detail.deliveryDetails : [])
  return rows
    .map((row) => {
      const deliveryDetailId = row.deliveryDetailId ?? row.id
      if (deliveryDetailId == null) return null
      return {
        deliveryDetailId,
        confirmedArrivalQty: row.confirmedArrivalQty ?? row.quantity ?? row.deliveryQty ?? row.plannedQuantity ?? 0,
        missingQty: 0,
        damagedQty: 0,
        remark: 'quantity matched'
      }
    })
    .filter(Boolean)
}

function firstValue(source = {}, ...keys) {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return null
}

function inboundQuantity(row = {}) {
  const value = Number(firstValue(
    row,
    'pendingInboundQty',
    'pending_inbound_qty',
    'remainingQuantity',
    'remaining_quantity',
    'inboundQuantity',
    'inboundQty',
    'quantity',
    'qty'
  ))
  return Number.isFinite(value) && value > 0 ? value : 0
}

function buildPendingInboundPayload(input = {}, processor = false) {
  const deliveryId = firstValue(input, 'shipmentId', 'shipment_id', 'deliveryId', 'delivery_id')
  const deliveryNo = firstValue(input, 'shipmentNo', 'shipment_no', 'deliveryNo', 'delivery_no')
  const rows = Array.isArray(input.details)
    ? input.details
    : (Array.isArray(input.detailList) ? input.detailList : [])
  const outsourceScope = firstValue(input, 'outsourceScope', 'outsource_scope')
  const processorTarget = processor
    ? firstValue(input, 'processorInboundTarget', 'processor_inbound_target') || (
      outsourceScope === 'operation' && rows.some((row) => !Boolean(firstValue(row, 'isLastOperation', 'is_last_operation')))
        ? 'semi_finished'
        : 'finished'
    )
    : undefined
  const processorWarehouse = processor
    ? (processorTarget === 'semi_finished' ? '半成品仓库' : '成品仓库')
    : undefined
  const detailList = rows
    .map((row) => {
      const quantity = inboundQuantity(row)
      if (quantity <= 0) return null
      const detail = {
        materialId: firstValue(row, 'materialId', 'material_id'),
        materialNo: firstValue(row, 'materialNo', 'material_no', 'partNo', 'part_no'),
        materialName: firstValue(row, 'materialName', 'material_name', 'partName', 'part_name'),
        materialMark: firstValue(row, 'materialMark', 'material_mark'),
        materialCategory: firstValue(row, 'materialCategory', 'material_category'),
        moldNo: firstValue(row, 'moldNo', 'mold_no'),
        partName: firstValue(row, 'partName', 'part_name'),
        specification: firstValue(row, 'specification', 'spec'),
        unit: firstValue(row, 'unit', 'unitName', 'unit_name') || '件',
        length: firstValue(row, 'length'),
        width: firstValue(row, 'width'),
        height: firstValue(row, 'height'),
        weight: firstValue(row, 'weight', 'totalWeight', 'total_weight'),
        actualWeight: firstValue(row, 'actualWeight', 'actual_weight'),
        weightToleranceMinusPercent: firstValue(row, 'weightToleranceMinusPercent', 'weight_tolerance_minus_percent'),
        weightTolerancePlusPercent: firstValue(row, 'weightTolerancePlusPercent', 'weight_tolerance_plus_percent'),
        weightToleranceMinusKg: firstValue(row, 'weightToleranceMinusKg', 'weight_tolerance_minus_kg'),
        weightTolerancePlusKg: firstValue(row, 'weightTolerancePlusKg', 'weight_tolerance_plus_kg'),
        unitPrice: firstValue(row, 'unitPrice', 'unit_price'),
        amount: firstValue(row, 'amount', 'totalAmount', 'total_amount'),
        batchNo: firstValue(row, 'batchNo', 'batch_no'),
        remark: firstValue(row, 'remark', 'note'),
        orderDetailId: firstValue(row, 'orderDetailId', 'order_detail_id', 'purchaseOrderDetailId', 'purchase_order_detail_id'),
        inboundQuantity: quantity,
        outsourceOrderId: firstValue(row, 'outsourceOrderId', 'outsource_order_id') || firstValue(input, 'outsourceOrderId', 'outsource_order_id'),
        outsourceScope: firstValue(row, 'outsourceScope', 'outsource_scope') || outsourceScope,
        isLastOperation: firstValue(row, 'isLastOperation', 'is_last_operation')
      }
      if (processor) {
        detail.processorDeliveryId = deliveryId
        detail.processorDeliveryDetailId = firstValue(row, 'processorDeliveryDetailId', 'processor_delivery_detail_id', 'id')
      } else {
        detail.supplierDeliveryId = deliveryId
        detail.supplierDeliveryDetailId = firstValue(
          row,
          'supplierDeliveryDetailId',
          'supplier_delivery_detail_id',
          'deliveryDetailId',
          'delivery_detail_id',
          'id'
        )
      }
      return detail
    })
    .filter(Boolean)
  return {
    inboundType: processor ? 3 : 1,
    inspectResult: 0,
    processorInboundTarget: processor ? processorTarget : undefined,
    partnerId: firstValue(input, 'partnerId', 'partner_id', 'processorId', 'processor_id', 'supplierId', 'supplier_id'),
    partnerName: firstValue(input, 'partnerName', 'partner_name', 'processorName', 'processor_name', 'supplierName', 'supplier_name'),
    orderId: processor ? undefined : firstValue(input, 'orderId', 'order_id', 'purchaseOrderId', 'purchase_order_id'),
    orderNo: processor ? undefined : firstValue(input, 'orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no'),
    deliveryId,
    deliveryNo,
    totalQuantity: detailList.reduce((sum, row) => sum + Number(row.inboundQuantity || 0), 0),
    warehouse: processor
      ? processorWarehouse
      : (firstValue(input, 'warehouse', 'warehouseName', 'warehouse_name') || undefined),
    remark: input.remark || '仓库待办入库登记',
    detailList
  }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  return Array.isArray(response) ? response : response?.data || response?.items || response?.tasks || []
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function normalizeRoleContext(role = ROLE_CONTEXT) {
  const key = String(role?.key || role?.roleResident || role?.roleKey || ROLE_CONTEXT.key).trim() || ROLE_CONTEXT.key
  const label = String(role?.label || ROLE_LABELS[key] || ROLE_CONTEXT.label).trim()
  const title = String(role?.title || `${label}常驻会话`).trim()
  return { key, label, title }
}

export const warehouseAiConversationApi = {
  roleContext: ROLE_CONTEXT,
  roleLabels: ROLE_LABELS,

  normalizeRoleContext,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '仓库人员对话', roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: role.key,
          roleContextLabel: role.label,
          roleContextTitle: role.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, `创建${role.label}工作台失败`, { state: {} })
    }
  },

  async getResidentSession(roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(role.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, `加载${role.label}工作台失败`, { state: {} })
    }
  },

  async getRoleQueueSummary(roleContext = ROLE_CONTEXT, options = {}) {
    const role = normalizeRoleContext(roleContext)
    const itemLimit = Math.min(Math.max(Number(options.itemLimit || options.limit || 200) || 200, 1), 200)
    const query = buildQuery({
      itemLimit,
      syncErpState: options.syncErpState === false ? 'false' : 'true',
      forceRefresh: options.forceRefresh ? 'true' : undefined
    })
    // 兼容旧版静态契约：url: `/api/sessions/role-queue/${encodeURIComponent(role.key)}?itemLimit=200`
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(role.key)}${query}`
      })
      return success(data)
    } catch (error) {
      return failure(error, `加载${role.label}待办摘要失败`)
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取仓库对账明细失败')
    }
  },

  async getReconcileStatementDetailDocumentChain(statementId, detailId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/document-chain`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取对账单据链失败')
    }
  },

  async downloadReconcileStatement(statementId) {
    try {
      const tempFilePath = await new Promise((resolve, reject) => {
        uni.downloadFile({
          url: caigouUrl(`/api/reconcile/statements/${encodeURIComponent(String(statementId))}/export`),
          header: reconcileDownloadHeaders(),
          timeout: 120000,
          success: (res) => {
            if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
              resolve(res.tempFilePath)
              return
            }
            reject(new Error(`下载对账单失败 (${res.statusCode})`))
          },
          fail: (error) => reject(new Error(error.errMsg || '下载对账单失败'))
        })
      })
      await new Promise((resolve, reject) => {
        uni.openDocument({
          filePath: tempFilePath,
          showMenu: true,
          success: resolve,
          fail: (error) => reject(new Error(error.errMsg || '打开对账单失败'))
        })
      })
      return success({ tempFilePath })
    } catch (error) {
      return failure(error, '下载对账单失败')
    }
  },

  async saveReconcileStatementDetailReview(statementId, detailId, input = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/review${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'PUT',
        data: {
          businessRevision: input.businessRevision,
          reviewRole: 'warehouse',
          remark: input.remark?.trim() || undefined,
          confirmed: input.confirmed ?? true
        }
      })
      return success(data)
    } catch (error) {
      return failure(error, '保存仓库对账明细复核失败')
    }
  },

  async submitReconcileWorkflowTask(taskId, action, input = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/workflow/tasks/${encodeURIComponent(String(taskId))}/${encodeURIComponent(String(action))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'POST',
        data: {
          businessRevision: input.businessRevision,
          comment: input.comment?.trim() || undefined
        }
      })
      return success(data)
    } catch (error) {
      return failure(error, action === 'reject' ? '仓库对账退回失败' : '仓库对账审批失败')
    }
  },

  async getSession(sessionId, roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    const query = role.key ? `?roleResident=${encodeURIComponent(role.key)}` : ''
    try {
      const data = await caigouRequest({ url: `/api/sessions/${encodeURIComponent(sessionId)}${query}` })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载会话失败', { state: {} })
    }
  },

  async listProcurementTraces(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces${buildQuery(params)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '订单中心加载失败', { data: [] })
    }
  },

  async listSidebarSummaries(roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(role.key)}`
      })
      return success(Array.isArray(data) ? data : [])
    } catch (error) {
      return failure(error, `同步${role.label}历史会话失败`, { data: [] })
    }
  },

  async getEventSnapshot(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/events/snapshot`
      })
      return success(Array.isArray(data) ? data : [])
    } catch (error) {
      return failure(error, '同步会话事件失败', { data: [] })
    }
  },

  async deleteSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}`,
        method: 'DELETE'
      })
      return success(data)
    } catch (error) {
      return failure(error, '删除会话失败')
    }
  },

  async sendMessage(sessionId, content, attachments = [], roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, displayContent: content, attachments, activeRoleKey: role.key },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送 AI 消息失败')
    }
  },

  async confirmWarehouseArrival(input = {}) {
    try {
      const deliveryId = input.deliveryId ?? input.delivery_id
      const detailResponse = await http.get(`/purchase/arrival-confirm/${encodeURIComponent(deliveryId || '')}`)
      const detail = detailResponse?.data || detailResponse || {}
      const response = await http.post(
        `/purchase/arrival-confirm/${encodeURIComponent(deliveryId || '')}/confirm`,
        {
          remark: input.remark || '仓库待办到货确认',
          confirmDetails: input.confirmDetails ?? input.confirm_details ?? arrivalConfirmDetails(detail)
        },
        { timeout: 120000 }
      )
      return erpActionResponse(response, '到货确认已提交 ERP')
    } catch (error) {
      return failure(error, '到货确认提交失败')
    }
  },

  async confirmWarehouseInbound(input = {}) {
    try {
      const inboundId = input.inboundId ?? input.inbound_id
      const response = await http.put(
        `/material/inbound/${encodeURIComponent(inboundId || '')}/confirm`,
        null,
        { timeout: 120000 }
      )
      return erpActionResponse(response, '入库确认已提交 ERP')
    } catch (error) {
      return failure(error, '入库确认提交失败')
    }
  },

  async confirmProcessorInbound(input = {}) {
    return this.registerWarehouseInbound(buildPendingInboundPayload(input, true))
  },

  async confirmSupplierInbound(input = {}) {
    return this.registerWarehouseInbound(buildPendingInboundPayload(input, false))
  },

  async registerWarehouseInbound(input = {}) {
    try {
      const response = await http.post('/material/inbound', input, { timeout: 120000 })
      return erpActionResponse(response, '入库登记已提交 ERP')
    } catch (error) {
      return failure(error, '入库登记提交失败')
    }
  },

  async confirmOutsourceMaterialShipment(input = {}) {
    try {
      const response = await http.post(
        '/entrust/material-supply/warehouse-tasks/confirm-shipped',
        {
          task_ids: input.taskIds ?? input.task_ids ?? [],
          logistics_company: input.logisticsCompany ?? input.logistics_company,
          tracking_no: input.trackingNo ?? input.tracking_no,
          remark: input.remark,
          line_weights: input.lineWeights ?? input.line_weights ?? []
        },
        { timeout: 120000 }
      )
      return erpActionResponse(response, '委外发货确认已提交 ERP')
    } catch (error) {
      return failure(error, '委外发货确认提交失败')
    }
  },

  async confirmMaterialHandoffTasks(taskIds = [], materialSelections = []) {
    try {
      const data = await caigouRequest({
        url: '/api/material-handoff/confirm',
        method: 'POST',
        data: { stage: 'warehouse', taskIds, materialSelections }
      })
      return normalizeHandoffConfirmation(data, taskIds)
    } catch (error) {
      return failure(error, '仓储二次确认失败')
    }
  },

  async confirmFinishedInboundTasks(inventoryIds = []) {
    return confirmFinishedInboundBatch(id => caigouRequest({
      url: '/api/finished-inbound/confirm', method: 'POST',
      data: { stage: 'warehouse', inventoryIds: [id] }
    }), inventoryIds)
  }
}
