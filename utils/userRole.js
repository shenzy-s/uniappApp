const ROLE_ALIASES = Object.freeze({
  supplier_user: 'supplier',
  entrust_supplier: 'supplier',
  entrust_supplier_user: 'supplier',
  outsource_processor: 'processor',
  machining_vendor: 'processor',
  entrust_processor: 'processor',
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
  })
}

function profileContainers(userInfo = {}) {
  const root = record(userInfo)
  return [root, record(root.user), record(root.profile), record(root.data)]
    .filter((item, index, list) => Object.keys(item).length && list.indexOf(item) === index)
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
