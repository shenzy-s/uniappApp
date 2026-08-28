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
