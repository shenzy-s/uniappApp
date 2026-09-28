export const PURCHASE_MANAGER_APPROVAL_PATH = '/pages/purchase/managerAiConversation/index'
export const PURCHASE_MANAGER_APPROVAL_NODE_CODE = 'PURCHASE_MANAGER_APPROVAL'
export const PROCUREMENT_MANAGER_APPROVAL_NODE_CODE = 'PROCUREMENT_MANAGER_APPROVAL'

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
    'workflow',
    'task',
    'request',
    'business',
    'pendingTask',
    'pending_task',
    'payload',
    'data',
    'values',
    'progress',
    'businessData',
    'business_data',
    'detail',
  ]
  const nestedListKeys = [
    'pendingTasks',
    'pending_tasks',
    'approvalTasks',
    'approval_tasks',
    'tasks',
    'nodes',
    'nodeList',
    'node_list',
    'items',
    'rows',
  ]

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
  const hasNodeIdentity = firstValue([source], [
    'nodeCode',
    'node_code',
    'nodeName',
    'node_name',
    'currentNodeCode',
    'current_node_code',
    'currentNodeName',
    'current_node_name',
  ]) !== undefined
  return hasNodeIdentity ? text(source.id) : ''
}

export function resolvePurchaseManagerApprovalContext(...inputs) {
  const sources = collectSources(inputs)
  const businessType = text(firstValue(sources, [
    'businessType',
    'business_type',
  ])).toLowerCase()
  const taskId = firstValue(sources, ['taskId', 'task_id', 'todoId', 'todo_id'])
    ?? firstValue(sources.slice(0, 1), ['id'])
  const businessId = firstValue(sources, [
    'businessId',
    'business_id',
    'requestId',
    'request_id',
  ])
  const instanceId = firstValue(sources, [
    'instanceId',
    'instance_id',
    'processInstanceId',
    'process_instance_id',
  ])
  const businessNo = firstValue(sources, [
    'businessNo',
    'business_no',
    'requestNo',
    'request_no',
    'orderNo',
    'order_no',
  ])
  const processCode = firstValue(sources, [
    'processCode',
    'process_code',
    'templateCode',
    'template_code',
  ])
  const matchedTaskSources = text(taskId)
    ? sources.filter((source) => sourceTaskId(source) === text(taskId))
    : []
  const nodeSources = [...matchedTaskSources, ...sources.filter((source) => !matchedTaskSources.includes(source))]
  const resolvedNodeCode = text(firstValue(nodeSources, [
    'nodeCode',
    'node_code',
    'currentNodeCode',
    'current_node_code',
  ])).toUpperCase()
  const resolvedNodeName = text(firstValue(nodeSources, [
    'nodeName',
    'node_name',
    'currentNodeName',
    'current_node_name',
  ]))

  return {
    isPurchaseManagerApproval: [
      PURCHASE_MANAGER_APPROVAL_NODE_CODE,
      PROCUREMENT_MANAGER_APPROVAL_NODE_CODE,
    ].includes(resolvedNodeCode)
      || resolvedNodeName.includes('采购主管'),
    nodeCode: resolvedNodeCode,
    nodeName: resolvedNodeName,
    businessType,
    taskId: text(taskId),
    businessId: text(businessId),
    instanceId: text(instanceId),
    businessNo: text(businessNo),
    processCode: text(processCode),
  }
}

function appendQuery(path, query = {}) {
  const queryText = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && text(value))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return queryText ? `${path}?${queryText}` : path
}

function isPositiveInteger(value) {
  return /^\d+$/.test(text(value)) && Number(text(value)) > 0
}

export function resolvePurchaseManagerApprovalRoute(input = {}, options = {}) {
  const context = resolvePurchaseManagerApprovalContext(input)
  const canRoute = context.isPurchaseManagerApproval
    && Boolean(context.taskId)
    && isPositiveInteger(context.businessId)
    && context.businessId !== context.businessNo
  const query = {
    roleResident: 'purchase_manager',
    businessType: context.businessType,
    businessId: context.businessId,
    businessNo: context.businessNo,
    requestNo: context.businessNo,
    taskId: context.taskId,
    instanceId: context.instanceId,
    nodeCode: context.nodeCode,
    nodeName: context.nodeName,
    processCode: context.processCode,
    mode: text(options.mode ?? input.mode) === 'view' ? 'view' : 'approve',
    autoOpen: options.autoOpen === false ? undefined : 1,
    from: text(options.from ?? input.from),
  }
  return {
    ...context,
    canRoute,
    path: PURCHASE_MANAGER_APPROVAL_PATH,
    query,
    url: canRoute ? appendQuery(PURCHASE_MANAGER_APPROVAL_PATH, query) : '',
  }
}
