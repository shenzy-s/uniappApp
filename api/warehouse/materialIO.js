import { API_CODE_SUCCESS } from '../../constants/app'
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

export const materialIOApi = {
  async listWarehouses(query = '', limit = 30) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      const res = await http.get('/material/mobile/warehouses', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load warehouses failed'))
    }
  },

  async listSystemWarehouses(query = '', limit = 1000) {
    try {
      const params = {
        pageNum: 1,
        pageSize: limit
      }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.warehouseName = keyword
      }
      const res = await http.get('/system/warehouse/list', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load system warehouses failed'))
    }
  },

  async listMaterials(query = '', limit = 30) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      const res = await http.get('/material/mobile/materials', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load materials failed'))
    }
  },

  async listPartners(query = '', limit = 30) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      const res = await http.get('/material/mobile/partners', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load partners failed'))
    }
  },

  async listProcureSuppliers(query = '', limit = 1000) {
    try {
      const params = {
        pageNum: 1,
        pageSize: limit,
        partnerType: 2
      }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.keyword = keyword
      }
      const res = await http.get('/master/supplier/list', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load procure suppliers failed'))
    }
  },

  async listPurchaseInboundDetails({ query = '', limit = 100, partnerId = null, orderId = null } = {}) {
    try {
      if (orderId != null) {
        const res = await http.get(`/purchase/order/detail/list/${encodeURIComponent(orderId)}`)
        return success(Array.isArray(res?.data) ? res.data : [], 'success')
      }
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      if (partnerId != null) {
        params.partnerId = partnerId
      }
      if (orderId != null) {
        params.orderId = orderId
      }
      const res = await http.get('/material/mobile/purchase-inbound-details', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load purchase inbound details failed'))
    }
  },

  async listPurchaseInboundOrders({ query = '', limit = 1000, partnerId = null, orderId = null } = {}) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      if (partnerId != null) {
        params.partnerId = partnerId
      }
      const res = await http.get('/material/mobile/purchase-inbound-details', params)
      const detailRows = Array.isArray(res?.rows) ? res.rows : []
      const orderMap = new Map()
      detailRows.forEach((detail) => {
        const orderIdValue = detail?.orderId ?? detail?.order_id
        if (orderIdValue == null) return
        const key = String(orderIdValue)
        const current = orderMap.get(key)
        const remainingQuantity = Number(detail?.remainingQuantity ?? detail?.remaining_quantity ?? 0)
        if (current) {
          current.detailCount += 1
          current.remainingQuantity += Number.isFinite(remainingQuantity) ? remainingQuantity : 0
          return
        }
        orderMap.set(key, {
          id: orderIdValue,
          orderId: orderIdValue,
          orderNo: detail?.orderNo ?? detail?.order_no ?? '',
          partnerId: detail?.partnerId ?? detail?.partner_id ?? null,
          partnerName: detail?.partnerName ?? detail?.partner_name ?? '',
          moldId: detail?.moldId ?? detail?.mold_id ?? null,
          moldNo: detail?.moldNo ?? detail?.mold_no ?? '',
          detailCount: 1,
          remainingQuantity: Number.isFinite(remainingQuantity) ? remainingQuantity : 0
        })
      })
      return success([...orderMap.values()], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load purchase inbound orders failed'))
    }
  },

  async listSupplierDeliveries({ query = '', limit = 100, partnerId = null } = {}) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      if (partnerId != null) {
        params.partnerId = partnerId
      }
      const res = await http.get('/material/mobile/supplier-deliveries', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load supplier deliveries failed'))
    }
  },

  async getSupplierDeliveryDetail(deliveryId) {
    try {
      const res = await http.get(`/material/mobile/supplier-deliveries/${deliveryId}`)
      return success(res?.data || res || {}, 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load supplier delivery detail failed'))
    }
  },

  async listProcessorPartners() {
    try {
      const res = await http.get('/entrust/arrival-confirm/suppliers')
      return success(Array.isArray(res?.data) ? res.data : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load processor partners failed'))
    }
  },

  async listProcessorDeliveries(partnerId = null) {
    try {
      const params = {}
      if (partnerId != null) params.supplierId = partnerId
      const res = await http.get('/entrust/arrival-confirm/inbound-pending', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load processor deliveries failed'))
    }
  },

  async getProcessorDeliveryLines(deliveryId) {
    try {
      const res = await http.get(`/entrust/arrival-confirm/inbound-pending/${encodeURIComponent(deliveryId)}/lines`)
      return success(Array.isArray(res?.rows) ? res.rows : (Array.isArray(res?.data) ? res.data : []), 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load processor delivery lines failed'))
    }
  },

  async listModifiableSupplierDeliveries(partnerId) {
    try {
      const res = await http.get('/purchase/supplier-delivery/modifiable-list', {
        pageNum: 1,
        pageSize: 1000,
        partnerId
      })
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load modifiable deliveries failed'))
    }
  },

  async getSupplierDeliveryModifyPreview(deliveryId) {
    try {
      const res = await http.get(`/purchase/supplier-delivery/${encodeURIComponent(deliveryId)}/modify-preview`)
      return success(res?.data || res || {}, 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load delivery modify preview failed'))
    }
  },

  async submitSupplierDeliveryModify(deliveryId, payload) {
    try {
      const res = await http.post(`/purchase/supplier-delivery/${encodeURIComponent(deliveryId)}/modify-request`, payload)
      return success(res?.data || res || {}, messageText(res?.msg || res?.message, '已提交发货单修改申请'))
    } catch (error) {
      return failure(messageText(error?.message, 'submit delivery modify request failed'))
    }
  },

  async listBatches({ query = '', limit = 30, warehouse = '', materialId = null } = {}) {
    try {
      const params = { limit }
      const keyword = normalizeText(query)
      if (keyword.length > 0) {
        params.q = keyword
      }
      const warehouseText = normalizeText(warehouse)
      if (warehouseText.length > 0) {
        params.warehouse = warehouseText
      }
      if (materialId != null) {
        params.materialId = materialId
      }
      const res = await http.get('/material/mobile/batches', params)
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load batches failed'))
    }
  },

  async listInboundRecords(limit = 10) {
    try {
      const res = await http.get('/material/mobile/inbound/list', { limit })
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load inbound records failed'))
    }
  },

  async listInboundConfirmations(query = {}) {
    try {
      const params = Object.fromEntries(
        Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== '')
      )
      const res = await http.get('/material/inbound/list', params)
      return {
        code: res?.code ?? API_CODE_SUCCESS,
        message: messageText(res?.msg || res?.message, 'success'),
        rows: Array.isArray(res?.rows) ? res.rows : [],
        total: Number(res?.total ?? 0)
      }
    } catch (error) {
      return failure(messageText(error?.message, '加载入库确认列表失败'))
    }
  },

  async getInboundConfirmation(id) {
    try {
      const res = await http.get(`/material/inbound/${encodeURIComponent(id)}`)
      return success(res?.data || {}, 'success')
    } catch (error) {
      return failure(messageText(error?.message, '加载入库详情失败'))
    }
  },

  async confirmInbound(id) {
    try {
      const res = await http.put(`/material/inbound/${encodeURIComponent(id)}/confirm`)
      return { code: res?.code ?? API_CODE_SUCCESS, message: messageText(res?.msg || res?.message, '确认成功') }
    } catch (error) {
      return failure(messageText(error?.message, '确认实物入库失败'))
    }
  },

  async deleteInbound(ids) {
    try {
      const idText = Array.isArray(ids) ? ids.join(',') : String(ids || '')
      const res = await http.delete(`/material/inbound/${encodeURIComponent(idText)}`)
      return { code: res?.code ?? API_CODE_SUCCESS, message: messageText(res?.msg || res?.message, 'delete inbound success') }
    } catch (error) {
      return failure(messageText(error?.message, 'delete inbound failed'))
    }
  },

  async saveInbound(payload) {
    try {
      const res = await http.post('/material/mobile/inbound/save', payload)
      if (res?.success === true) {
        return success(res, 'success')
      }
      return failure(messageText(res?.error || res?.message || res?.msg, 'save inbound failed'))
    } catch (error) {
      return failure(messageText(error?.message, 'save inbound failed'))
    }
  },

  async saveInboundConfirmation(payload) {
    try {
      const res = await http.post('/material/inbound', payload)
      return { code: res?.code ?? API_CODE_SUCCESS, message: messageText(res?.msg || res?.message, '新增成功'), data: res?.data || res }
    } catch (error) {
      return failure(messageText(error?.message, 'save inbound confirmation failed'))
    }
  },

  async listOutboundRecords(limit = 10) {
    try {
      const res = await http.get('/material/mobile/outbound/list', { limit })
      return success(Array.isArray(res?.rows) ? res.rows : [], 'success')
    } catch (error) {
      return failure(messageText(error?.message, 'load outbound records failed'))
    }
  },

  async saveOutbound(payload) {
    try {
      const res = await http.post('/material/mobile/outbound/save', payload)
      if (res?.success === true) {
        return success(res, 'success')
      }
      return failure(messageText(res?.error || res?.message || res?.msg, 'save outbound failed'))
    } catch (error) {
      return failure(messageText(error?.message, 'save outbound failed'))
    }
  }
}
