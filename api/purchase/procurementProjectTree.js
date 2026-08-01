import { apiFailure, apiSuccess, roleConversationRequest } from '../ai/roleConversation'

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function roleContext(roleKey) {
  if (roleKey === 'purchase_manager') {
    return { key: 'purchase_manager', label: '采购主管', title: '采购主管AI对话' }
  }
  return { key: 'purchase_user', label: '采购人员', title: '采购人员AI对话' }
}

function sessionIdOf(response = {}) {
  return firstText(response.session_id, response.sessionId, response.id, response.session?.id)
}

function sessionState(response = {}) {
  return record(response.state || response.data?.state || response.session?.state)
}

function matchesExistingSession(response = {}, node = {}) {
  const expectedOrderSupplierId = firstText(node.orderSupplierId, node.order_supplier_id)
  if (!expectedOrderSupplierId) return Boolean(sessionIdOf(response))
  const state = sessionState(response)
  const actualOrderSupplierId = firstText(state.orderSupplierId, state.order_supplier_id)
  return firstText(state.sessionKind, state.session_kind) === 'buyer_supplier_order' &&
    actualOrderSupplierId === expectedOrderSupplierId
}

export function isProcurementProjectSessionSummary(summary = {}) {
  const kind = firstText(summary.sessionKind, summary.session_kind).toLowerCase()
  const conversationKind = firstText(summary.conversationKind, summary.conversation_kind).toLowerCase()
  if (['procurement_business', 'buyer_supplier_order', 'buyer_preorder_inquiry', 'buyer_purchase_execution'].includes(kind) || conversationKind === 'supplier_order') return true
  const context = record(summary.procurementContext || summary.procurement_context)
  return Boolean(
    firstText(
      context.orderSupplierId,
      context.order_supplier_id,
      context.dispatchId,
      context.dispatch_id,
      context.groupId,
      context.group_id
    ) || (
      firstText(context.orderId, context.order_id) &&
      firstText(context.orderNo, context.order_no)
    )
  )
}

async function requestOrThrow(input) {
  return roleConversationRequest(input)
}

export const procurementProjectTreeApi = {
  async list(roleKey, state = 'active', keyword = '') {
    try {
      const query = [
        `roleKey=${encodeURIComponent(roleKey)}`,
        `state=${encodeURIComponent(state)}`,
        keyword ? `keyword=${encodeURIComponent(keyword.trim())}` : ''
      ].filter(Boolean).join('&')
      return apiSuccess(await requestOrThrow({ url: `/api/procurement/sidebar-tree?${query}` }))
    } catch (error) {
      return apiFailure(error, '采购项目读取失败', { data: { projects: [] } })
    }
  },

  async openBusinessSession({ roleKey, node = {}, context = {}, title = '' } = {}) {
    try {
      const existingSessionId = firstText(node.sessionId, node.session_id, node.conversationId, node.conversation_id)
      if (existingSessionId) {
        try {
          const existing = await requestOrThrow({ url: `/api/sessions/${encodeURIComponent(existingSessionId)}` })
          if (matchesExistingSession(existing, node)) {
            return apiSuccess({ sessionId: existingSessionId, session: existing, created: false })
          }
        } catch (error) {
          if (Number(error?.statusCode) !== 404) throw error
        }
      }

      const orderSupplierId = firstText(node.orderSupplierId, node.order_supplier_id)
      let session
      if (orderSupplierId) {
        session = await requestOrThrow({
          url: `/api/procurement/supplier-orders/${encodeURIComponent(orderSupplierId)}/buyer-session`,
          method: 'POST',
          data: {}
        })
      } else {
        const role = roleContext(roleKey)
        session = await requestOrThrow({
          url: '/api/sessions',
          method: 'POST',
          data: {
            title: title || firstText(node.title, node.label, node.supplierName, node.supplier_name, '采购项目对话'),
            roleContextKey: role.key,
            roleContextLabel: role.label,
            roleContextTitle: role.title,
            procurementContext: context
          }
        })
      }
      const sessionId = sessionIdOf(session)
      if (!sessionId) throw new Error('项目业务会话缺少 sessionId')
      return apiSuccess({ sessionId, session, created: sessionId !== existingSessionId })
    } catch (error) {
      return apiFailure(error, '项目业务会话打开失败')
    }
  }
}
