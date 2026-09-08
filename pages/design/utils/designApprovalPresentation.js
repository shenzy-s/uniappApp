const object = value => value && typeof value === 'object' && !Array.isArray(value) ? value : {}
const list = value => Array.isArray(value) ? value : []
const text = (...values) => values.find(value => typeof value === 'string' && value.trim())?.trim() || ''

export function buildApprovalHistoryDetailRow(item = {}) {
  const source = { ...object(item?.payload), ...object(item) }
  const id = (...values) => values.filter(value => value !== undefined && value !== null).map(String).find(value => /^\d+$/.test(value) && Number(value) > 0) || ''
  const businessId = id(source.businessId, source.business_id, source.requestId, source.request_id)
  if (!businessId) return null
  return {
    requestId: businessId,
    businessId,
    requestNo: text(source.businessNo, source.business_no, source.requestNo, source.request_no),
    instanceId: id(source.instanceId, source.instance_id),
    businessType: text(source.businessType, source.business_type),
    sourceMode: 'workflow',
    readOnly: true,
    historyMode: true,
    historyAction: text(source.action, source.actionLabel, source.action_label),
    focusSection: 'approval_history',
    title: text(source.title),
    nodeName: text(source.nodeName, source.node_name)
  }
}

export function approvalPresentationSources(detail = {}) {
  const sources = []
  const queue = [object(detail)]
  const seen = new Set()
  while (queue.length) {
    const source = queue.shift()
    if (seen.has(source)) continue
    seen.add(source)
    sources.push(source)
    for (const key of ['workflow', 'progress', 'data', 'detail', 'instance', 'processInstance', 'process_instance', 'request', 'requestInfo', 'request_info', 'businessData', 'business_data']) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) queue.push(source[key])
    }
  }
  return sources
}

export function approvalPresentationValue(detail, ...keys) {
  for (const source of approvalPresentationSources(detail)) {
    const value = text(...keys.map(key => source[key]))
    if (value) return value
  }
  return ''
}

export function approvalPresentationList(detail, ...keys) {
  for (const source of approvalPresentationSources(detail)) {
    for (const key of keys) {
      if (list(source[key]).length) return source[key]
    }
  }
  return []
}

export function approvalPersonName(person) {
  if (typeof person === 'string') return person.trim()
  const source = object(person)
  return text(source.nickName, source.nick_name, source.userName, source.user_name, source.assigneeName, source.assignee_name, source.approverName, source.approver_name, source.name)
}

export function approvalNodePeople(node = {}) {
  const actionUser = text(node.actionUserName, node.action_user_name, node.actionUser)
  if (['approved', 'completed', 'rejected'].includes(text(node.status).toLowerCase()) && actionUser) return [actionUser]
  const users = [node.approverUsers, node.approver_users, node.pendingUsers, node.pending_users, node.people, node.approvers, node.assigneeNames, node.assignee_names]
    .map(value => list(value).map(approvalPersonName).filter(Boolean))
    .find(names => names.length) || []
  if (users.length) return [...new Set(users)]
  const name = text(node.approvers, node.approverName, node.approver_name, node.assigneeName, node.assignee_name, actionUser)
  if (name) return [name]
  return (node.nodeType || node.node_type) === 'end' && ['approved', 'completed'].includes(node.status) ? ['系统'] : []
}

export function approvalCcNames(detail) {
  return [...new Set(approvalPresentationList(detail, 'ccTasks', 'cc_tasks', 'ccUsers', 'cc_users', 'ccNames', 'cc_names')
    .map(user => text(user?.ccUserName, user?.cc_user_name) || approvalPersonName(user)).filter(Boolean))]
}

export function approvalInstanceInfo(detail) {
  for (const source of approvalPresentationSources(detail)) {
    const instance = object(source.instance || source.processInstance || source.process_instance)
    if (Object.keys(instance).length) return instance
  }
  return {}
}

export function approvalPresentationStatus(detail, workflowRows = []) {
  const instance = approvalInstanceInfo(detail)
  const status = text(instance.status, instance.approvalStatus, instance.approval_status,
    approvalPresentationValue(detail, 'approvalStatus', 'approval_status')).toLowerCase()
  const statuses = {
    pending: ['审批中', 'active'], design_pending: ['审批中', 'active'], pending_design: ['审批中', 'active'],
    approved: ['已通过', 'done'], completed: ['已完成', 'done'],
    rejected: ['已驳回', 'reject'], cancelled: ['已撤销', 'waiting'], canceled: ['已撤销', 'waiting']
  }
  let result = statuses[status]
  if (!result) {
    if (workflowRows.some(row => row.tone === 'reject')) result = statuses.rejected
    else if (workflowRows.some(row => row.tone === 'active')) result = statuses.pending
    else if (workflowRows.length && workflowRows.every(row => row.tone === 'done')) result = statuses.completed
    else result = ['待审批', 'waiting']
  }
  return { statusLabel: result[0], statusTone: result[1] }
}

// Order detail nodes describe purchasing progress, not the approval workflow.
export function mergeApprovalPurchasePresentation(current = {}, purchase = {}) {
  const merged = { ...object(current), ...object(purchase) }
  for (const key of ['nodes', 'records', 'workflow', 'progress', 'instance', 'processInstance', 'process_instance', 'ccTasks', 'cc_tasks']) {
    if (current[key] !== undefined) merged[key] = current[key]
    else if (key === 'nodes') delete merged[key]
  }
  return merged
}
