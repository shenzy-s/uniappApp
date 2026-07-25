import { executeAiAction, navigateAiRoute } from './aiActionRouter'
import { firstText, getArray, getRecord, normalizeAiUiAction } from '../utils/aiConversationContract'

const TYPE_ACTIONS = Object.freeze({
  quality_inspection_todo: { actionType: 'quality.inspection.open' },
  quality_exception: { actionType: 'quality.exception.open' },
  quotation_submitted: { actionType: 'outsource.award.open' },
  outsource_order_approval_pending: { actionType: 'procurement.approval_inbox.open' },
  processor_exception_reported: { actionType: 'outsource.exception.open' },
  processor_progress_reported: { actionType: 'outsource.progress.open' },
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

export async function openAiNotification(notification = {}, context = {}) {
  const payload = getRecord(notification.payload)
  const uiAction = normalizeAiUiAction(getArray(payload.uiActions, getArray(payload.ui_actions))[0])
  if (uiAction) return executeAiAction({ ...context, action: uiAction })
  const routePath = firstText(payload.routePath, payload.route_path)
  if (routePath) return navigateAiRoute(routePath, getRecord(payload.routeQuery, getRecord(payload.route_query)))
  const todoType = firstText(payload.todoType, payload.todo_type)
  if (TODO_ACTIONS[todoType]) return executeAiAction({ ...context, action: { actionType: TODO_ACTIONS[todoType], payload } })
  const type = firstText(notification.notificationType, notification.notification_type, payload.notificationType, payload.notification_type, payload.type)
  if (TYPE_ACTIONS[type]) return executeAiAction({ ...context, action: { ...TYPE_ACTIONS[type], payload } })
  console.warn('[ai-notification] unsupported', { roleKey: context.roleKey, notificationType: type })
  return { handled: false, reason: 'UNSUPPORTED_NOTIFICATION' }
}
