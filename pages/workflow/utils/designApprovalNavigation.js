// Workflow-subpackage-only design-order approval routing.
export const DESIGN_ORDER_BUSINESS_TYPE = 'design_order'
export const DESIGN_ORDER_APPROVAL_PATH = '/pages/design/managerAiConversation/index'
export const MOLD_MANAGER_APPROVAL_PATH = '/pages/design/moldManagerAiConversation/index'

function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function text(value) {
  return value == null ? '' : String(value).trim()
}

function firstValue(sources, keys) {
  for (const source of sources) {
    for (const key of keys) {
      const value = source?.[key]
      if (value !== undefined && value !== null && text(value)) return value
    }
  }
  return undefined
}

function collectSources(inputs = []) {
  const queue = inputs.flat().filter(isRecord)
  const sources = []
  const seen = new Set()
  const nestedKeys = [
    'instance',
    'processInstance',
    'process_instance',
    'task',
    'workflow',
    'payload',
    'values',
    'data',
    'businessData',
    'business_data',
    'detail',
    'selected',
    'pendingTask',
    'pending_task',
  ]
  const nestedListKeys = ['pendingTasks', 'pending_tasks', 'tasks', 'items', 'rows']
  while (queue.length) {
    const source = queue.shift()
    if (!isRecord(source) || seen.has(source)) continue
    seen.add(source)
    sources.push(source)
    nestedKeys.forEach((key) => {
      if (isRecord(source[key])) queue.push(source[key])
    })
    nestedListKeys.forEach((key) => {
      if (Array.isArray(source[key])) queue.push(...source[key].filter(isRecord))
    })
  }
  return sources
}

function sourceTaskId(source = {}) {
  const explicit = firstValue([source], ['taskId', 'task_id', 'todoId', 'todo_id'])
  if (explicit !== undefined) return text(explicit)
  const hasNodeIdentity = firstValue([source], ['nodeCode', 'node_code', 'nodeName', 'node_name']) !== undefined
  return hasNodeIdentity ? text(source.id) : ''
}

function approvalRole(nodeCode, nodeName) {
  const code = text(nodeCode).toUpperCase()
  const name = text(nodeName)
  if (code === 'DESIGN_MANAGER_APPROVAL' || name.includes('设计主管')) return 'design_manager'
  if (code === 'MOLD_MANAGER_APPROVAL' || name.includes('模具总经理') || name.includes('模具董事长')) return 'mold_manager'
  return ''
}

export function resolveDesignOrderTodoContext(...inputs) {
  const sources = collectSources(inputs)
  const businessType = text(firstValue(sources, ['businessType', 'business_type'])).toLowerCase()
  const taskId = firstValue(sources, ['taskId', 'task_id', 'todoId', 'todo_id'])
    ?? firstValue(sources.slice(0, 1), ['id'])
  const businessId = firstValue(sources, ['businessId', 'business_id', 'requestId', 'request_id'])
  const instanceId = firstValue(sources, ['instanceId', 'instance_id', 'processInstanceId', 'process_instance_id'])
  const businessNo = firstValue(sources, ['businessNo', 'business_no', 'requestNo', 'request_no', 'orderNo', 'order_no'])
  const matchedTaskSources = text(taskId)
    ? sources.filter((source) => sourceTaskId(source) === text(taskId))
    : []
  const nodeSources = [...matchedTaskSources, ...sources.filter((source) => !matchedTaskSources.includes(source))]
  const nodeCode = firstValue(nodeSources, ['nodeCode', 'node_code', 'currentNodeCode', 'current_node_code'])
  const nodeName = firstValue(nodeSources, ['nodeName', 'node_name', 'currentNodeName', 'current_node_name'])
  const roleResident = approvalRole(nodeCode, nodeName)
  return {
    isDesignOrder: businessType === DESIGN_ORDER_BUSINESS_TYPE,
    isDedicatedApproval: businessType === DESIGN_ORDER_BUSINESS_TYPE && Boolean(roleResident),
    businessType,
    taskId: text(taskId),
    businessId: text(businessId),
    instanceId: text(instanceId),
    businessNo: text(businessNo),
    nodeCode: text(nodeCode),
    nodeName: text(nodeName),
    roleResident,
  }
}

function appendQuery(path, query = {}) {
  const queryText = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && text(value))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return queryText ? `${path}?${queryText}` : path
}

export function resolveDesignOrderApprovalRoute(input = {}, options = {}) {
  const context = resolveDesignOrderTodoContext(input)
  const canRoute = context.isDedicatedApproval && Boolean(context.taskId && context.businessId)
  const approvalPath = context.roleResident === 'mold_manager'
    ? MOLD_MANAGER_APPROVAL_PATH
    : DESIGN_ORDER_APPROVAL_PATH
  const query = {
    businessType: DESIGN_ORDER_BUSINESS_TYPE,
    roleResident: context.roleResident,
    taskId: context.taskId,
    businessId: context.businessId,
    instanceId: context.instanceId,
    mode: text(options.mode ?? input.mode) === 'view' ? 'view' : 'approve',
    autoOpen: options.autoOpen === false ? undefined : 1,
    from: text(options.from ?? input.from),
  }
  return {
    ...context,
    canRoute,
    path: approvalPath,
    query,
    url: canRoute ? appendQuery(approvalPath, query) : '',
  }
}
