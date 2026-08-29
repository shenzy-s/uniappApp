const ROLE_ALIASES = Object.freeze({
  buyer: 'purchase_user',
  purchase: 'purchase_user',
  general: 'general_manager',
  supplier_user: 'supplier',
  entrust_supplier: 'supplier',
  entrust_supplier_user: 'processor',
  outsource_processor: 'processor',
  machining_vendor: 'processor',
  entrust_processor: 'processor',
  entrust_mold_manager: 'mold_manager',
  purchase_supervisor: 'purchase_manager',
  purchase_director: 'purchase_manager',
  entrust_purchase_manager: 'purchase_manager',
  finance: 'finance_user',
  finance_manager: 'finance_user',
  vice_general_manager: 'general_manager',
  deputy_general_manager: 'general_manager',
  entrust_general_manager: 'general_manager',
  quality: 'quality_user',
  warehouse: 'warehouse_user',
})

const LEGACY_AI_AGENT_PERMISSION_MAP = Object.freeze({
  'ai:agent:designUser': 'ai:procurementConversation:designUser',
  'ai:agent:purchaseManager': 'ai:procurementConversation:purchaseManager',
  'ai:agent:purchaseUser': 'ai:procurementConversation:purchaseUser',
  'ai:agent:productionPlanner': 'ai:procurementConversation:productionPlanner',
  'ai:agent:productionLeader': 'ai:procurementConversation:productionLeader',
  'ai:agent:designManager': 'ai:procurementConversation:designManager',
  'ai:agent:warehouseUser': 'ai:procurementConversation:warehouseUser',
  'ai:agent:processor': 'ai:procurementConversation:processor',
  'ai:agent:qualityUser': 'ai:procurementConversation:qualityUser',
  'ai:agent:generalManager': 'ai:procurementConversation:generalManager',
  'ai:agent:supplier': 'ai:procurementConversation:supplier',
  'ai:agent:financeUser': 'ai:procurementConversation:financeUser',
  'ai:agent:materialUser': 'ai:procurementConversation:materialUser',
})

function toArray(value) {
  return Array.isArray(value) ? value : value ? [value] : []
}

function record(value) {
  return value && typeof value === 'object' ? value : {}
}

export function normalizeUserRoleKey(role) {
  if (role == null) return ''
  const source = typeof role === 'string' ? role : record(role)
  const raw = typeof source === 'string'
    ? source
    : source.roleKey
      || source.role_key
      || source.key
      || source.code
      || source.name
      || source.roleName
      || source.role_name
      || source.label
      || source.title
      || source.role
      || ''
  const normalized = String(raw).trim().toLowerCase().replace(/-/g, '_')
  return ROLE_ALIASES[normalized] || normalized
}

function appendRoleKeys(target, value) {
  toArray(value).forEach((item) => {
    const key = normalizeUserRoleKey(item)
    if (key && !target.includes(key)) target.push(key)
  })
}

function appendPermissionKeys(target, value) {
  toArray(value).forEach((item) => {
    const permission = String(item || '').trim()
    if (permission && !target.includes(permission)) target.push(permission)
    const canonicalPermission = LEGACY_AI_AGENT_PERMISSION_MAP[permission]
    if (canonicalPermission && !target.includes(canonicalPermission)) target.push(canonicalPermission)
  })
}

function profileContainers(userInfo = {}) {
  const root = record(userInfo)
  const containers = []
  const pending = [root]
  const visited = new Set()
  while (pending.length) {
    const current = record(pending.shift())
    if (!Object.keys(current).length || visited.has(current)) continue
    visited.add(current)
    containers.push(current)
    ;['user', 'profile', 'data'].forEach((key) => {
      if (current[key] && typeof current[key] === 'object') pending.push(current[key])
    })
  }
  return containers
}

export function resolveUserRoleKeys(userInfo = {}) {
  const roles = []
  profileContainers(userInfo).forEach((profile) => {
    appendRoleKeys(roles, [
      profile.roleKey,
      profile.role_key,
      profile.activeRoleKey,
      profile.active_role_key,
      profile.currentRoleKey,
      profile.current_role_key,
    ])
    appendRoleKeys(roles, profile.roles)
    appendRoleKeys(roles, profile.role)
    appendRoleKeys(roles, profile.user_role_info)
    appendRoleKeys(roles, profile.roleInfo)
    appendRoleKeys(roles, profile.role_info)
  })
  return roles
}

export function resolveUserPermissionKeys(userInfo = {}) {
  const permissions = []
  profileContainers(userInfo).forEach((profile) => {
    appendPermissionKeys(permissions, profile.permissions)
    appendPermissionKeys(permissions, profile.perms)
  })
  return permissions
}

export function userHasAnyRole(userInfo = {}, requiredRoles = []) {
  const required = toArray(requiredRoles).map(normalizeUserRoleKey).filter(Boolean)
  if (!required.length) return true
  const roles = resolveUserRoleKeys(userInfo)
  if (roles.includes('admin')) return true
  return required.some((role) => roles.includes(role))
}
