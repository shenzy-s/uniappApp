function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function text(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function records(value) {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

function textList(value) {
  if (Array.isArray(value)) return value.map((item) => text(item)).filter(Boolean)
  const valueText = text(value)
  return valueText ? [valueText] : []
}

function uniqueTexts(values = []) {
  return Array.from(new Set(values.map((item) => text(item)).filter(Boolean)))
}

function numericText(value) {
  const valueText = text(value)
  return /^\d+$/.test(valueText) ? valueText : ''
}

function numericTextList(value) {
  const values = Array.isArray(value) ? value : text(value).split(',')
  return uniqueTexts(values.map((item) => numericText(item)))
}

export function normalizeDesignApprovalConfig(source) {
  const queue = [source]
  const seen = new Set()
  let fallback = {}
  while (queue.length) {
    const current = queue.shift()
    if (!isRecord(current) || seen.has(current)) continue
    seen.add(current)
    if (!Object.keys(fallback).length) fallback = current
    if (Array.isArray(current.nodes) || isRecord(current.process)) return current
    ;['data', 'config', 'launchConfig', 'launch_config', 'result', 'payload'].forEach((key) => {
      if (isRecord(current[key])) queue.push(current[key])
    })
  }
  return fallback
}

export function designApprovalNodeCode(node = {}) {
  return text(node.nodeCode, node.node_code, node.code, node.id)
}

export function designApprovalNodeName(node = {}) {
  const raw = text(node.nodeName, node.node_name, node.name)
  const code = designApprovalNodeCode(node).toUpperCase()
  const names = {
    DESIGN_MANAGER_APPROVAL: '设计主管审批',
    MOLD_MANAGER_APPROVAL: '模具总经理审批',
    GENERAL_MANAGER_APPROVAL: '董事长审批',
    PURCHASE_MANAGER_APPROVAL: '采购主管审批',
    PROCUREMENT_MANAGER_APPROVAL: '采购主管审批',
    DESIGN_JOINT_APPROVAL: '设计主管/董事长审批',
    END: '结束'
  }
  if (raw && !/^[A-Za-z][A-Za-z0-9_-]*$/.test(raw)) return raw
  return names[code] || '审批节点'
}

export function normalizeDesignApprovalNodes(config = {}) {
  return records(normalizeDesignApprovalConfig(config).nodes)
    .map((node, index) => ({ node, index }))
    .filter(({ node }) => text(node.nodeType, node.node_type).toLowerCase() === 'approval')
    .sort((left, right) => {
      const leftOrder = Number(left.node.nodeOrder ?? left.node.node_order)
      const rightOrder = Number(right.node.nodeOrder ?? right.node.node_order)
      return (Number.isFinite(leftOrder) ? leftOrder : left.index) - (Number.isFinite(rightOrder) ? rightOrder : right.index)
    })
    .map(({ node }) => node)
}

// 对齐网页端 DesignApprovalLaunchDrawer.renderNodes：模具主管与总经理为同序或签节点，合并展示并补结束节点
export function designApprovalRenderNodes(nodes = []) {
  if (!nodes.length) return []
  const rendered = []
  for (let index = 0; index < nodes.length; index += 1) {
    const node = nodes[index]
    const nextNode = nodes[index + 1]
    const pairCodes = new Set([designApprovalNodeCode(node), designApprovalNodeCode(nextNode || {})])
    if (nextNode && pairCodes.has('MOLD_MANAGER_APPROVAL') && pairCodes.has('GENERAL_MANAGER_APPROVAL')) {
      rendered.push({ node, groupedNodes: [node, nextNode], terminal: false, key: `${designApprovalNodeCode(node)}+${designApprovalNodeCode(nextNode)}`, name: '模具主管/总经理审批' })
      index += 1
      continue
    }
    rendered.push({ node, groupedNodes: null, terminal: false, key: designApprovalNodeCode(node), name: designApprovalNodeName(node) })
  }
  rendered.push({ node: { nodeCode: 'END', nodeName: '结束', nodeType: 'end' }, groupedNodes: null, terminal: true, key: 'END', name: '结束' })
  return rendered
}

export function designApprovalProcessName(config = {}, fallback = '设计审批') {
  const process = normalizeDesignApprovalConfig(config).process
  return text(isRecord(process) ? process.processName : '', isRecord(process) ? process.process_name : '', fallback)
}

export function normalizeDesignApprovalUser(user = {}, roleName = '') {
  if (!isRecord(user)) return null
  const value = numericText(user.userId ?? user.user_id ?? user.id ?? user.value)
  if (!value) return null
  const displayName = text(
    user.nickName,
    user.nick_name,
    user.displayName,
    user.display_name,
    user.realName,
    user.real_name,
    user.fullName,
    user.full_name,
    user.userName,
    user.user_name,
    user.name,
    user.label
  )
  const displayNamePriority = text(user.nickName, user.nick_name)
    ? 4
    : text(user.displayName, user.display_name, user.realName, user.real_name, user.fullName, user.full_name)
      ? 3
      : text(user.userName, user.user_name)
        ? 2
        : displayName
          ? 1
          : 0
  return {
    ...user,
    value,
    label: displayName || '姓名未返回',
    hasDisplayName: Boolean(displayName && displayName !== value),
    displayNamePriority,
    roleName: text(roleName, user.roleName, user.role_name),
    deptName: text(user.deptName, user.dept_name),
    postNames: textList(user.postNames ?? user.post_names)
  }
}

function mergeUser(current, incoming) {
  if (!current) return incoming
  if (!incoming) return current
  const currentHasName = current.hasDisplayName === true
  const incomingHasName = incoming.hasDisplayName === true
  const preferIncomingName = incomingHasName && (
    !currentHasName || Number(incoming.displayNamePriority || 0) > Number(current.displayNamePriority || 0)
  )
  return {
    ...current,
    ...incoming,
    value: current.value,
    label: preferIncomingName ? incoming.label : current.label,
    hasDisplayName: currentHasName || incomingHasName,
    displayNamePriority: Math.max(Number(current.displayNamePriority || 0), Number(incoming.displayNamePriority || 0)),
    roleName: text(current.roleName, incoming.roleName),
    deptName: text(current.deptName, incoming.deptName),
    postNames: uniqueTexts([...(current.postNames || []), ...(incoming.postNames || [])])
  }
}

function designApprovalUserMap(node = {}, includeExplicit = false) {
  const users = new Map()
  const add = (source, roleName = '') => {
    const user = normalizeDesignApprovalUser(source, roleName)
    if (!user) return
    users.set(user.value, mergeUser(users.get(user.value), user))
  }
  records(node.candidateUsers ?? node.candidate_users).forEach((user) => add(user))
  records(node.roles).forEach((role) => {
    const roleName = text(role.roleName, role.role_name, role.name)
    records(role.candidateUsers ?? role.candidate_users).forEach((user) => add(user, roleName))
  })
  records(node.resolvedAssigneeUsers ?? node.resolved_assignee_users).forEach((user) => add(user))
  if (includeExplicit) {
    ;[
      ...records(node.fixedApproverUsers ?? node.fixed_approver_users),
      ...records(node.approverUsers ?? node.approver_users),
      ...records(node.users)
    ].forEach((user) => add(user))
  }
  return users
}

export function designApprovalNodeCandidates(node = {}) {
  return Array.from(designApprovalUserMap(node).values()).filter((user) => user.hasDisplayName)
}

export function designApprovalFixedUsers(node = {}) {
  const users = designApprovalUserMap(node, true)
  const explicitUsers = [
    ...records(node.fixedApproverUsers ?? node.fixed_approver_users),
    ...records(node.approverUsers ?? node.approver_users),
    ...records(node.users)
  ].map((user) => normalizeDesignApprovalUser(user)).filter(Boolean)
  const ids = numericTextList(
    node.approverUserIds
      ?? node.approver_user_ids
      ?? node.userIds
      ?? node.user_ids
      ?? node.approverIds
      ?? node.approver_ids
  )
  const result = []
  const seen = new Set()
  const add = (user) => {
    if (!user || seen.has(user.value)) return
    seen.add(user.value)
    result.push(user)
  }
  explicitUsers.forEach((user) => add(mergeUser(users.get(user.value), user)))
  ids.forEach((id) => add(users.get(id) || { value: id, label: '姓名未返回', hasDisplayName: false, roleName: '', deptName: '', postNames: [] }))
  return result
}

export function designApprovalNodeCanSelectUser(node = {}) {
  return text(node.selectionMode, node.selection_mode, 'role_auto') === 'role_user_select'
}

export function designApprovalUserMeta(user = {}, includeRole = true) {
  return uniqueTexts([
    text(user.deptName, user.dept_name),
    ...textList(user.postNames ?? user.post_names),
    includeRole ? text(user.roleName, user.role_name) : ''
  ]).join(' / ')
}

export function designApprovalFixedUserText(node = {}) {
  return designApprovalFixedUsers(node).map((user) => user.label || '姓名未返回').join('、')
}

const DESIGN_CODE_LABELS = {
  hardware: '五金',
  steel: '钢料',
  stock_prepare: '备料',
  mold_repair: '修改图纸',
  design_stock_prepare_approval: '设计备料审批',
  new_model: '新模',
  repair_other: '修模改模',
  repair_model: '返修',
  change_model: '改模',
  standard_hardware: '标准五金',
  standard: '标准件',
  attached_order: '附图订购',
  misumi: '米思米',
  upload: '上传导入',
  design_upload: '设计上传',
  manual: '手工录入',
  system: '系统生成',
  approval_confirm: '审批确认',
  approval_pending: '待审批',
  approval_in_progress: '审批中',
  approved: '已下单 / 待供应商接单',
  converted: '已生成采购单',
  design_approved: '设计已审批',
  design_pending: '待设计主管审批',
  design_submitted: '设计已提交',
  finish_inbound: '完工入库',
  follow_up: '跟单催货',
  imported: '已提交',
  importable: '待提交',
  order_created: '已下单 / 待供应商接单',
  order_placed: '已下单 / 待供应商接单',
  parsed: '待提交',
  pending: '待审批',
  draft: '草稿',
  place_order: '待下单',
  procurement_design_imported: '已提交',
  purchase_order_pending_supplier_acceptance: '待供应商接单',
  receiving_inspection: '收货验收',
  rejected: '已驳回',
  shipping_logistics: '发货物流',
  split_group: '拆单分组',
  submitted: '已提交',
  supplier_decision: '供应商接单或拒单',
  upload_import: '上传导入',
  drawing_processing: '图纸处理中',
  processing: '处理中',
  queued: '排队处理中',
  completed: '已完成',
  done: '已完成',
  failed: '处理失败',
  error: '处理失败',
  in_progress: '处理中',
  active: '处理中',
  current: '当前节点',
  waiting_external: '等待外部处理',
  waiting: '待处理',
  skipped: '已跳过',
  cancelled: '已取消',
  canceled: '已取消',
  pending_quality_dispatch: '待品质分发',
  pending_solution: '待填解决方法',
  pending_parallel_processing: '内部与供应商同步处理中',
  pending_procurement_review: '待采购发起',
  pending_supplier_collaboration: '待采购发起',
  pending_supplier_reply: '待供应商回复',
  pending_buyer_confirmation: '待采购确认',
  pending_supplier_ack: '待供应商确认',
  pending_procurement_archive: '待采购归档',
  pending_reporter_confirm: '待上报方确认',
  pending_quality_archive: '待品质归档',
  pending_design_manager_approval: '待设计主管审批',
  pending_general_manager_approval: '待董事长审批',
  pending_procurement_manager_approval: '待采购主管审批',
  pending_purchase: '待采购处理',
  pending_procurement: '待采购处理',
  archive: '已处理归档',
  archived: '已归档',
  closed: '已关闭',
  has_drawing: '有图',
  available: '有图',
  no_drawing: '无图',
  missing: '无图',
  matched: '已匹配',
  unmatched: '未匹配',
  idle_matched: '已匹配闲置料',
  idle_unmatched: '未匹配闲置料',
  submit: '提交',
  approve: '通过',
  reject: '驳回',
  transfer: '转交',
  resubmit: '重新提交',
  add: '新增',
  added: '新增',
  remove: '删除',
  removed: '删除',
  modify: '修改',
  modified: '修改',
  change: '变更',
  changed: '变更',
  quantity_change: '数量变更',
  quantity_changed: '数量变更',
  drawing_change: '图纸变更',
  supplier_quote: '供应商报价',
  supplier_price: '供应商价格',
  material_price_table: '材料价格表',
  standard_price: '标准价格',
  calculated: '系统核算'
}

export function designCodeLabel(value, fallback = '-') {
  const raw = text(value)
  if (!raw) return fallback
  if (/[\u4e00-\u9fff]/.test(raw)) return raw === '已下单' || raw === '下单' ? '已下单 / 待供应商接单' : raw
  const key = raw.toLowerCase().replace(/[\s-]+/g, '_')
  if (DESIGN_CODE_LABELS[key]) return DESIGN_CODE_LABELS[key]
  return /^[a-z][a-z0-9_.:/-]*$/i.test(raw) ? fallback : raw
}

export function designStatusLabel(value, fallback = '-') {
  return designCodeLabel(value, text(value) ? (fallback === '-' ? '未知状态' : fallback) : fallback)
}

const DESIGN_APPROVAL_STATUS_LABELS = {
  draft: '草稿',
  design_pending: '待设计主管审批',
  pending_design: '待设计主管审批',
  pending: '待审批',
  waiting: '等待处理',
  active: '审批中',
  current: '当前节点',
  in_progress: '审批中',
  approval_pending: '待审批',
  design_approved: '设计审批已通过',
  approved: '已通过',
  completed: '已完成',
  done: '已完成',
  rejected: '已驳回',
  not_required: '无需审批',
  skipped: '已跳过',
  cancelled: '已取消',
  canceled: '已取消'
}

export function designApprovalStatusLabel(value, fallback = '-') {
  const raw = text(value)
  if (!raw) return fallback
  if (/[\u4e00-\u9fff]/.test(raw)) return raw
  const key = raw.toLowerCase().replace(/[\s-]+/g, '_')
  return DESIGN_APPROVAL_STATUS_LABELS[key] || (fallback === '-' ? '未知状态' : fallback)
}

export function designBusinessTypeLabel(value, fallback = '-') {
  return designCodeLabel(value, fallback)
}

export function designDrawingStatusLabel(value, fallback = '-') {
  return designCodeLabel(value, fallback)
}
