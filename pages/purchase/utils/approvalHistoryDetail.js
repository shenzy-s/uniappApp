const text = (...values) => values.find((value) => value !== undefined && value !== null && String(value).trim() !== '')?.toString().trim() || ''
const list = (value) => Array.isArray(value) ? value.filter((item) => item && typeof item === 'object') : []
function record(value) {
  if (typeof value === 'string') {
    try { return record(JSON.parse(value)) } catch { return {} }
  }
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function historyInstanceId(row = {}) {
  // A history row id identifies an action, not its workflow instance.
  const id = text(row.instanceId, row.instance_id)
  return /^\d+$/.test(id) && Number(id) > 0 ? id : ''
}

export function historyStatus(value) {
  const key = text(value).toLowerCase()
  if (['approve', 'approved', 'agree', 'pass', 'passed'].includes(key)) return { label: '已通过', tone: 'done' }
  if (['submit', 'submitted', 'start', 'started'].includes(key)) return { label: '已提交', tone: 'done' }
  if (['complete', 'completed', 'done'].includes(key)) return { label: '已完成', tone: 'done' }
  if (['reject', 'rejected', 'refuse', 'refused'].includes(key)) return { label: '已驳回', tone: 'danger' }
  if (['cancel', 'cancelled', 'canceled'].includes(key)) return { label: '已撤回', tone: 'muted' }
  if (['pending', 'processing', 'in_progress'].includes(key)) return { label: '审批中', tone: 'pending' }
  if (key === 'waiting') return { label: '待流转', tone: 'muted' }
  if (['transfer', 'transferred'].includes(key)) return { label: '已转交', tone: 'muted' }
  if (['return', 'returned'].includes(key)) return { label: '已退回', tone: 'danger' }
  return { label: /[\u4e00-\u9fff]/.test(key) ? text(value) : '状态同步中', tone: 'muted' }
}

export function historyDate(value) {
  return text(value).replace('T', ' ').slice(0, 19) || '-'
}

export function normalizeHistoryDetail(source = {}, row = {}) {
  const data = record(source)
  const instance = record(data.instance || data.processInstance || data.process_instance)
  const payload = record(instance.payload || instance.businessPayload || instance.business_payload)
  const businessData = record(data.businessData || data.business_data)
  const records = list(data.records || data.recordList).map((item, index) => ({
    ...item,
    key: text(item.id, index),
    title: text(item.nodeName, item.node_name, '发起'),
    person: text(item.approverName, item.approver_name, item.actionUserName, item.action_user_name, '-'),
    time: historyDate(item.actionTime || item.action_time),
    comment: text(item.comment, item.opinion, item.remark),
    ...historyStatus(item.action || item.status),
  }))
  const nodes = list(data.nodes || data.nodeList).map((node, index) => {
    const matching = records.filter((item) => {
      const code = text(node.nodeCode, node.node_code)
      const id = text(node.nodeId, node.node_id)
      return (code && code === text(item.nodeCode, item.node_code)) || (id && id === text(item.nodeId, item.node_id))
    })
    const start = text(node.nodeType, node.node_type) === 'start'
    const latest = matching[matching.length - 1] || (start ? records.find((item) => ['submit', 'submitted', 'start', 'started'].includes(text(item.action).toLowerCase())) : null)
    const state = historyStatus(node.status)
    const actor = text(node.actionUserName, node.action_user_name, latest?.person === '-' ? '' : latest?.person)
    const candidates = list(node.pendingUsers || node.pending_users).length
      ? list(node.pendingUsers || node.pending_users) : list(node.approverUsers || node.approver_users)
    const people = actor ? [actor] : candidates.map((user) => text(user.nickName, user.nick_name, user.userName, user.user_name)).filter(Boolean)
    if (start && !people.length) people.push(text(instance.initiatorName, instance.initiator_name, row.initiatorName, row.initiator_name))
    return {
      key: text(node.id, node.key, index), title: text(node.nodeName, node.node_name, '流程节点'),
      ...state, people: [...new Set(people.filter(Boolean))],
      personStatus: state.tone === 'done' ? (start ? '已提交' : '已处理') : state.label,
      timeLabel: start ? '发起日期' : '处理日期',
      time: historyDate(node.completedAt || node.completed_at || latest?.actionTime || latest?.action_time || node.startedAt || node.started_at || (start ? instance.startTime || instance.start_time : '')),
      comment: text(node.actionComment, node.action_comment, latest?.comment),
      purchaseNode: text(node.nodeCode, node.node_code).toUpperCase() === 'PURCHASE_MANAGER_APPROVAL',
    }
  })
  const type = text(instance.businessType, instance.business_type, row.businessType, row.business_type)
  const businessId = text(instance.businessId, instance.business_id, data.requestId, data.request_id, row.businessId, row.business_id)
  const details = [businessData.details, businessData.items, data.details, data.items, payload.details, payload.items, payload.outsourceItems, payload.outsource_items].map(list).find((items) => items.length) || []
  const request = { ...payload, ...instance, requestId: businessId, requestNo: text(instance.businessNo, instance.business_no, row.businessNo, row.business_no), businessType: type }
  return {
    title: text(instance.title, row.title, request.requestNo, '审批记录'),
    businessNo: request.requestNo,
    businessType: type,
    businessId,
    ...historyStatus(instance.status || row.action),
    summary: [
      { label: '流程名称', value: text(instance.processName, instance.process_name, request.requestNo, '-') },
      { label: '当前节点', value: text(instance.currentNodeName, instance.current_node_name, row.nodeName, row.node_name, '-') },
      { label: '发起人', value: text(instance.initiatorName, instance.initiator_name, row.initiatorName, row.initiator_name, '-') },
      { label: '发起时间', value: historyDate(instance.startTime || instance.start_time) },
    ],
    nodes, records,
    ccNames: [...new Set(list(data.ccTasks || data.cc_tasks).map((item) => text(item.ccUserName, item.cc_user_name, item.userName)).filter(Boolean))],
    canViewMaterials: details.length > 0 || (Boolean(businessId) && ['design_order', 'purchase_request', 'outsource_order', 'outsource_order_approval'].includes(type)),
    // Do not propagate pending task/actions from the workflow response to a history view.
    approvalDetail: { request, payload, businessData, details, nodes: data.nodes || [], records: data.records || [] },
  }
}
