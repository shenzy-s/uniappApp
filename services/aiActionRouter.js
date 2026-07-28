import { firstText, getRecord, normalizeAiUiAction } from '../utils/aiConversationContract'

const handlers = new Map()

const ROUTES = Object.freeze({
  '/entrust/project': '/pages/entrust/project/index',
  '/entrust/project/list': '/pages/entrust/project/index',
  '/entrust/inquiry': '/pages/entrust/inquiry/index',
  '/entrust/inquiry/list': '/pages/entrust/inquiry/index',
  '/entrust/exception': '/pages/entrust/exception/index',
  '/entrust/production': '/pages/processor/progress/index',
  '/entrust/production/list': '/pages/processor/progress/index',
  '/entrust/drawing': '/pages/processor/drawing/index',
  '/supplier/quote': '/pages/entrust/quotation/index',
  '/entrust/inquiry/order/my-orders': '/pages/processor/order/index',
  '/entrust/fulfillment/material-shipment/list': '/pages/processor/material-receipt/index',
  '/warehouse/outsource-delivery': '/pages/warehouse/outsourceDelivery/index',
  '/workflow/todo': '/pages/workflow/todo/index',
  '/quality/inspection-task': '/pages/quality/inspectionTask/index',
  '/quality/exception-center': '/pages/quality/exceptionCenter/index',
  '/pages/entrust/project/index': '/pages/entrust/project/index',
  '/pages/entrust/inquiry/index': '/pages/entrust/inquiry/index',
  '/pages/entrust/exception/index': '/pages/entrust/exception/index',
  '/pages/entrust/exceptionReport/index': '/pages/entrust/exceptionReport/index',
  '/pages/workflow/todo/index': '/pages/workflow/todo/index',
  '/pages/warehouse/outsourceDelivery/index': '/pages/warehouse/outsourceDelivery/index',
  '/pages/processor/order/index': '/pages/processor/order/index',
  '/pages/processor/inquiry/index': '/pages/processor/inquiry/index',
  '/pages/processor/material-receipt/index': '/pages/processor/material-receipt/index',
  '/pages/processor/progress/index': '/pages/processor/progress/index',
  '/pages/processor/drawing/index': '/pages/processor/drawing/index',
  '/pages/processor/product-ship/index': '/pages/processor/product-ship/index',
  '/pages/quality/inspectionTask/index': '/pages/quality/inspectionTask/index',
  '/pages/quality/exceptionCenter/index': '/pages/quality/exceptionCenter/index'
})

const ACTION_ROUTES = Object.freeze({
  'outsource.project.open': '/pages/entrust/project/index',
  'outsource.award.open': '/pages/entrust/inquiry/index',
  'outsource.inquiry.open': '/pages/entrust/inquiry/index',
  'outsource.material_ship.open': '/pages/warehouse/outsourceDelivery/index',
  'outsource.exception.open': '/pages/entrust/exception/index',
  'outsource.progress.open': '/pages/processor/progress/index',
  'outsource.drawing.open': '/pages/processor/drawing/index',
  'file.download': '/pages/processor/drawing/index',
  'procurement.approval_inbox.open': '/pages/workflow/todo/index',
  'quality.inspection.open': '/pages/quality/inspectionTask/index',
  'quality.exception.open': '/pages/quality/exceptionCenter/index',
  'processor.inquiry_quote.open': '/pages/processor/inquiry/index',
  'supplier.quote.open': '/pages/entrust/quotation/index',
  'processor.order_accept.open': '/pages/processor/order/index',
  'processor.material_receipt.open': '/pages/processor/material-receipt/index',
  'processor.progress_report.open': '/pages/processor/progress/index',
  'processor.exception_report.open': '/pages/entrust/exceptionReport/index',
  'processor.inquiry.merged_drawing.download': '/pages/processor/drawing/index',
  'processor.inquiry_quote.submit': '/pages/processor/inquiry/index',
  'processor.material_receipt.submit': '/pages/processor/material-receipt/index',
  'processor.progress_report.submit': '/pages/processor/progress/index',
  'processor.exception_report.submit': '/pages/entrust/exceptionReport/index'
})

function cleanQuery(query = {}) {
  return Object.keys(getRecord(query)).reduce((result, key) => {
    const value = query[key]
    if (value !== undefined && value !== null && String(value) !== '') result[key] = value
    return result
  }, {})
}

function queryString(query) {
  return Object.entries(cleanQuery(query)).map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`).join('&')
}

export function buildAiRoute(path, query = {}) {
  const raw = firstText(path)
  const withoutQuery = raw.split('?')[0]
  const mobilePath = ROUTES[withoutQuery] || (Object.values(ROUTES).includes(withoutQuery) ? withoutQuery : '')
  if (!mobilePath) return ''
  const existingQuery = {}
  const rawQuery = raw.includes('?') ? raw.slice(raw.indexOf('?') + 1) : ''
  rawQuery.split('&').filter(Boolean).forEach((part) => {
    const [key, ...rest] = part.split('=')
    try { existingQuery[decodeURIComponent(key)] = decodeURIComponent(rest.join('=')) } catch { /* ignore malformed ERP query */ }
  })
  const suffix = queryString({ ...existingQuery, ...query })
  return suffix ? `${mobilePath}?${suffix}` : mobilePath
}

export function registerAiAction(actionType, handler) {
  if (firstText(actionType) && typeof handler === 'function') handlers.set(firstText(actionType), handler)
  return () => handlers.delete(firstText(actionType))
}

export async function navigateAiRoute(path, query = {}) {
  const url = buildAiRoute(path, query)
  if (!url) return { handled: false, reason: 'UNSUPPORTED_ROUTE' }
  return new Promise((resolve) => {
    uni.navigateTo({
      url,
      success: () => resolve({ handled: true }),
      fail: () => uni.redirectTo({ url, success: () => resolve({ handled: true }), fail: () => resolve({ handled: false, reason: 'NAVIGATION_FAILED' }) })
    })
  })
}

function actionQuery(action = {}) {
  const payload = getRecord(action.payload)
  const actionType = firstText(action.actionType)
  const routePath = firstText(action.routePath, payload.routePath, payload.route_path)
  const routeQuery = getRecord(action.routeQuery)
  const supplierQuoteRoute = actionType === 'supplier.quote.open' || routePath === '/supplier/quote'
  return {
    ...routeQuery,
    keyword: firstText(payload.keyword),
    invitationId: firstText(payload.invitationId, payload.invitation_id),
    orderId: firstText(payload.orderId, payload.order_id),
    orderNo: firstText(payload.orderNo, payload.order_no),
    groupNo: firstText(payload.groupNo, payload.group_no),
    supplierId: firstText(payload.supplierId, payload.supplier_id),
    shipmentId: firstText(payload.shipmentId, payload.shipment_id),
    projectNo: firstText(payload.projectNo, payload.project_no),
    moldCode: firstText(payload.moldCode, payload.mold_code, payload.moldNo, payload.mold_no),
    partCode: firstText(payload.partCode, payload.part_code, payload.partNo, payload.part_no),
    taskId: firstText(payload.taskId, payload.task_id),
    inspectionNo: firstText(payload.inspectionNo, payload.inspection_no),
    exceptionId: firstText(payload.exceptionId, payload.exception_id),
    todoId: firstText(payload.todoId, payload.todo_id),
    action: firstText(
      routeQuery.action,
      payload.action,
      actionType === 'processor.inquiry_quote.open' || supplierQuoteRoute ? 'quote' : ''
    ),
    stage: firstText(payload.stage, actionType === 'processor.order_accept.open' ? 'pending_accept' : ''),
    mode: firstText(payload.mode, actionType === 'processor.exception_report.open' ? 'processor' : ''),
    autoOpen: firstText(payload.autoOpen, payload.auto_open, '1')
  }
}

export async function executeAiAction(context = {}) {
  const action = normalizeAiUiAction(context.action || context.interaction || {}) || {}
  const actionType = firstText(action.actionType)
  const handler = handlers.get(actionType) || context.handlers?.[actionType]
  try {
    if (handler) return { handled: true, ...(await handler({ ...context, action })) }
    if (actionType === 'chat.suggested_question.send' || (!actionType && action.prompt)) {
      if (!action.prompt || typeof context.sendPrompt !== 'function') return { handled: false, reason: 'MISSING_PROMPT_HANDLER' }
      await context.sendPrompt(action.prompt)
      return { handled: true, refreshConversation: true }
    }
    if (actionType === 'conversation.focus') {
      if (typeof context.focusMessage === 'function') {
        await context.focusMessage(action)
        return { handled: true }
      }
      if (action.prompt && typeof context.sendPrompt === 'function') {
        await context.sendPrompt(action.prompt)
        return { handled: true, refreshConversation: true }
      }
    }
    const routePath = actionType === 'erp.page.open'
      ? firstText(action.routePath, action.payload?.routePath, action.payload?.route_path)
      : ACTION_ROUTES[actionType]
    if (routePath) return navigateAiRoute(routePath, actionQuery(action))
  } catch (error) {
    return { handled: false, reason: 'ACTION_FAILED', error }
  }
  console.warn('[ai-action] unsupported', { roleKey: context.roleKey, actionType, routePath: action.routePath || '' })
  return { handled: false, reason: 'UNSUPPORTED_ACTION' }
}

export const AI_ACTION_FALLBACK_MESSAGE = '当前移动端暂不支持该操作，请前往对应业务页面处理。'
