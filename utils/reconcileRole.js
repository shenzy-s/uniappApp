export const RECONCILE_SUPPLIER_ROLE_KEYS = Object.freeze([
  'supplier',
  'supplier_user',
  'entrust_supplier',
  'entrust_supplier_user',
])

export const RECONCILE_PROCESSOR_ROLE_KEYS = Object.freeze([
  'processor',
  'outsource_processor',
  'machining_vendor',
  'entrust_processor',
])

export function normalizeReconcileRoleKey(role) {
  if (role == null) return ''
  const value = typeof role === 'string'
    ? role
    : role.roleKey || role.role_key || role.key || role.name || ''
  return String(value).trim().toLowerCase()
}

export function normalizeReconcileRoleKeys(roles = []) {
  return (Array.isArray(roles) ? roles : [])
    .map(normalizeReconcileRoleKey)
    .filter(Boolean)
}

export function resolveReconcileActorType(roles = [], entry = '') {
  const roleKeys = normalizeReconcileRoleKeys(roles)
  if (roleKeys.includes('admin')) return ''
  if (roleKeys.some((role) => RECONCILE_PROCESSOR_ROLE_KEYS.includes(role))) return 'processor'
  if (roleKeys.some((role) => RECONCILE_SUPPLIER_ROLE_KEYS.includes(role))) return 'supplier'
  const requestedActor = String(entry || '').trim().toLowerCase()
  return requestedActor === 'supplier' || requestedActor === 'processor' ? requestedActor : ''
}
