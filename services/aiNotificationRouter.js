import { executeAiAction, navigateAiRoute } from './aiActionRouter'
import { firstText, getArray, getRecord, normalizeAiUiAction } from '../utils/aiConversationContract'

const TYPE_ACTIONS = Object.freeze({
  quality_inspection_todo: { actionType: 'quality.inspection.open' },
  quality_exception: { actionType: 'quality.exception.open' },
  quotation_submitted: { actionType: 'outsource.award.open' },
  outsource_order_approval_pending: { actionType: 'procurement.approval_inbox.open' },
  processor_exception_reported: { actionType: 'outsource.exception.open' },
  processor_progress_reported: { actionType: 'outsource.progress.open' },
  purchase_quote_pending: { actionType: 'supplier.quote.open' },
  order_pending_accept: { actionType: 'processor.order_accept.open' },
  material_shipment_pending: { actionType: 'processor.material_receipt.open' },
  processor_order_cancelled: { actionType: 'processor.order_accept.open' }
})

const TODO_ACTIONS = Object.freeze({
  quality_inspection: 'quality.inspection.open',
  quality_issue: 'quality.exception.open',
  approval_todo: 'procurement.approval_inbox.open',
  outsource_confirmation: 'outsource.inquiry.open',
  outsource_material_supply_task: 'outsource.material_ship.open',
  outsource_exception: 'outsource.exception.open',
  outsource_project_decision_needed: 'outsource.project.open',
  outsource_followup: 'outsource.project.open'
})

function parseRecord(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value
  if (typeof value !== 'string' || !value.trim()) return {}
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function notificationType(notification, payload) {
  return firstText(
    notification.notificationType,
    notification.notification_type,
    payload.notificationType,
    payload.notification_type,
    payload.type
  )
}

function supplierQuoteQuery(notification, payload) {
  const rawActions = payload.uiActions || payload.ui_actions
  const actions = Array.isArray(rawActions) ? rawActions : []
  const action = parseRecord(actions[0])
  const routeQuery = parseRecord(action.routeQuery || action.route_query)
  return {
    ...routeQuery,
    action: 'quote',
    status: firstText(routeQuery.status, payload.status, 'quote_pending'),
    from: firstText(routeQuery.from, payload.from, 'agent'),
    groupNo: firstText(
      routeQuery.groupNo,
      routeQuery.group_no,
      payload.groupNo,
      payload.group_no,
      notification.groupNo,
      notification.group_no
    ),
    supplierId: firstText(
      routeQuery.supplierId,
      routeQuery.supplier_id,
      payload.supplierId,
      payload.supplier_id,
      notification.supplierId,
      notification.supplier_id
    ),
    taskId: firstText(
      routeQuery.taskId,
      routeQuery.task_id,
      payload.taskId,
      payload.task_id,
      notification.taskId,
      notification.task_id
    )
  }
}

export async function openAiNotification(notification = {}, context = {}) {
  const payload = parseRecord(notification.payload)
  const type = notificationType(notification, payload)
  // 采购待报价是供应商端的固定业务入口。历史通知可能没有 uiActions，
  // 或 payload 被接口序列化为 JSON 字符串，因此按通知类型直接路由最可靠。
  if (type === 'purchase_quote_pending') {
    return navigateAiRoute('/supplier/quote', supplierQuoteQuery(notification, payload))
  }
  const uiAction = normalizeAiUiAction(getArray(payload.uiActions, getArray(payload.ui_actions))[0])
  if (uiAction) return executeAiAction({ ...context, action: uiAction })
  const routePath = firstText(payload.routePath, payload.route_path)
  if (routePath) return navigateAiRoute(routePath, getRecord(payload.routeQuery, getRecord(payload.route_query)))
  const todoType = firstText(payload.todoType, payload.todo_type)
  if (TODO_ACTIONS[todoType]) return executeAiAction({ ...context, action: { actionType: TODO_ACTIONS[todoType], payload } })
  if (TYPE_ACTIONS[type]) return executeAiAction({ ...context, action: { ...TYPE_ACTIONS[type], payload } })
  console.warn('[ai-notification] unsupported', { roleKey: context.roleKey, notificationType: type })
  return { handled: false, reason: 'UNSUPPORTED_NOTIFICATION' }
}
