import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const source = readFileSync(resolve(root, 'utils/userRole.js'), 'utf8')

function loadRoleHelpers() {
  const runnable = source
    .replace(/export const /g, 'const ')
    .replace(/export function /g, 'function ')
  return new Function(`${runnable}
return {
  normalizeUserRoleKey,
  resolveUserRoleKeys,
  resolveUserPermissionKeys,
  userHasAnyRole,
}`)()
}

const {
  normalizeUserRoleKey,
  resolveUserRoleKeys,
  resolveUserPermissionKeys,
  userHasAnyRole,
} = loadRoleHelpers()

test('role resolver reads the expanded getInfo role list', () => {
  const profile = {
    roles: ['mold_manager', 'general_manager'],
    permissions: ['ai:procurementConversation:generalManager'],
  }

  assert.deepEqual(resolveUserRoleKeys(profile), ['mold_manager', 'general_manager'])
  assert.deepEqual(resolveUserPermissionKeys(profile), ['ai:procurementConversation:generalManager'])
  assert.equal(userHasAnyRole(profile, ['mold_manager', 'entrust_mold_manager']), true)
})

test('role resolver reads roles nested under the user payload', () => {
  const profile = {
    permissions: ['ai:procurementConversation:generalManager'],
    user: {
      role: [
        { roleKey: 'mold-manager' },
        { role_key: 'general_manager' },
      ],
    },
  }

  assert.deepEqual(resolveUserRoleKeys(profile), ['mold_manager', 'general_manager'])
  assert.equal(normalizeUserRoleKey({ roleName: 'mold-manager' }), 'mold_manager')
  assert.equal(userHasAnyRole(profile, ['mold_manager']), true)
})

test('role resolver keeps ordinary production accounts out of mold manager access', () => {
  const profile = {
    roles: [{ roleKey: 'production_planner' }],
    permissions: ['scheduling:smart:list'],
  }

  assert.deepEqual(resolveUserRoleKeys(profile), ['production_planner'])
  assert.equal(userHasAnyRole(profile, ['mold_manager', 'entrust_mold_manager']), false)
})

test('legacy AI agent permissions expose their matching conversation permissions', () => {
  const permissionPairs = [
    ['ai:agent:designUser', 'ai:procurementConversation:designUser'],
    ['ai:agent:purchaseManager', 'ai:procurementConversation:purchaseManager'],
    ['ai:agent:purchaseUser', 'ai:procurementConversation:purchaseUser'],
    ['ai:agent:productionPlanner', 'ai:procurementConversation:productionPlanner'],
    ['ai:agent:productionLeader', 'ai:procurementConversation:productionLeader'],
    ['ai:agent:designManager', 'ai:procurementConversation:designManager'],
    ['ai:agent:warehouseUser', 'ai:procurementConversation:warehouseUser'],
    ['ai:agent:processor', 'ai:procurementConversation:processor'],
    ['ai:agent:qualityUser', 'ai:procurementConversation:qualityUser'],
    ['ai:agent:generalManager', 'ai:procurementConversation:generalManager'],
    ['ai:agent:supplier', 'ai:procurementConversation:supplier'],
    ['ai:agent:financeUser', 'ai:procurementConversation:financeUser'],
    ['ai:agent:materialUser', 'ai:procurementConversation:materialUser'],
  ]

  permissionPairs.forEach(([legacyPermission, canonicalPermission]) => {
    assert.deepEqual(
      resolveUserPermissionKeys({ permissions: [legacyPermission] }),
      [legacyPermission, canonicalPermission]
    )
  })
})

test('special and unknown agent permissions are not promoted to active AI access', () => {
  assert.deepEqual(
    resolveUserPermissionKeys({ permissions: [
      'ai:agent:moldManager',
      'ai:agent:outsourceManager',
      'ai:agent:outsourceAuto',
      'ai:agent:unknown',
    ] }),
    ['ai:agent:moldManager', 'ai:agent:outsourceManager', 'ai:agent:outsourceAuto', 'ai:agent:unknown']
  )
})

test('nested getInfo permissions are resolved without changing source order', () => {
  assert.deepEqual(
    resolveUserPermissionKeys({ data: { user: { perms: [
      'ai:agent:designUser',
      'ai:procurementConversation:designUser',
      'ai:agent:materialUser',
    ] } } }),
    [
      'ai:agent:designUser',
      'ai:procurementConversation:designUser',
      'ai:agent:materialUser',
      'ai:procurementConversation:materialUser',
    ]
  )
})

test('backend processor alias does not become supplier role', () => {
  assert.deepEqual(resolveUserRoleKeys({ roles: ['entrust_supplier_user'] }), ['processor'])
  assert.equal(userHasAnyRole({ roles: ['entrust_supplier_user'] }, ['supplier']), false)
  assert.equal(userHasAnyRole({ roles: ['entrust_supplier_user'] }, ['processor']), true)
})

test('backend AI role aliases resolve to their canonical mobile roles', () => {
  const roleAliases = [
    ['buyer', 'purchase_user'],
    ['purchase', 'purchase_user'],
    ['general', 'general_manager'],
    ['entrust_mold_manager', 'mold_manager'],
    ['purchase_supervisor', 'purchase_manager'],
    ['purchase_director', 'purchase_manager'],
    ['entrust_purchase_manager', 'purchase_manager'],
    ['finance', 'finance_user'],
    ['finance_manager', 'finance_user'],
    ['vice_general_manager', 'general_manager'],
    ['deputy_general_manager', 'general_manager'],
    ['entrust_general_manager', 'general_manager'],
    ['quality', 'quality_user'],
    ['warehouse', 'warehouse_user'],
  ]

  roleAliases.forEach(([alias, canonicalRole]) => {
    const profile = { roles: [alias] }
    assert.deepEqual(resolveUserRoleKeys(profile), [canonicalRole])
    assert.equal(userHasAnyRole(profile, [canonicalRole]), true)
  })
})

test('backend AI role aliases do not grant another AI role identity', () => {
  const roleAliases = [
    ['buyer', 'purchase_manager'],
    ['purchase', 'supplier'],
    ['general', 'finance_user'],
    ['entrust_mold_manager', 'design_manager'],
    ['purchase_supervisor', 'purchase_user'],
    ['purchase_director', 'general_manager'],
    ['entrust_purchase_manager', 'supplier'],
    ['finance', 'general_manager'],
    ['finance_manager', 'purchase_manager'],
    ['vice_general_manager', 'finance_user'],
    ['deputy_general_manager', 'mold_manager'],
    ['entrust_general_manager', 'design_manager'],
    ['quality', 'processor'],
    ['warehouse', 'material_user'],
  ]

  roleAliases.forEach(([alias, unrelatedRole]) => {
    assert.equal(userHasAnyRole({ roles: [alias] }, [unrelatedRole]), false)
  })
})
